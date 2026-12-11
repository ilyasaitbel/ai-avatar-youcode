import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls, useGLTF } from '@react-three/drei'
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm'
import * as THREE from 'three'

/**
 * Avatar 3D VRM — Seed-san
 *
 * Technologies :
 * - three.js : moteur 3D WebGL ;
 * - React Three Fiber : rendu déclaratif d'une scène Three.js dans React ;
 * - @pixiv/three-vrm : chargement du squelette et des blendshapes du modèle.
 *
 * Animations réellement implémentées :
 * - clignement automatique des yeux (toutes les ~4 s) ;
 * - respiration très légère (mouvement vertical de la scène) ;
 * - suivi de la caméra/souris par la tête et les yeux (VRM lookAt) ;
 * - balancement idle ;
 * - expressions faciales pilotées par les boutons sous l'avatar ;
 * - lip sync : les blendshapes aa/ih/ou/ee/oh suivent le niveau audio
 *   fourni par le hook useSpeechAvatar (voix synthétisée ou micro).
 */

const MODEL_URL = '/models/seed-san.vrm'

/**
 * Enregistre le plugin VRM sur le loader GLTF.
 *
 * Cette fonction doit être la MÊME pour `useGLTF` et pour `preload` :
 * drei met le loader en cache par classe, donc un preload configuré
 * différemment produirait un modèle sans squelette ni blendshapes.
 */
const extendLoader = (loader) => loader.register((parser) => new VRMLoaderPlugin(parser))

// Expressions proposées → nom du blendshape dans le fichier VRM.
const EXPRESSIONS = {
  neutral: null,
  happy: 'happy',
  thinking: 'sad',
  surprised: 'surprised',
  angry: 'angry',
  wink: 'blinkLeft',
}

// Les cinq voyelles standard d'un VRM, utilisées pour le lip sync.
const MOUTH_EXPRESSIONS = ['aa', 'ee', 'ih', 'oh', 'ou']

function AvatarModel({ expression, speechRef, style }) {
  // Le plugin VRM sait lire le squelette, les matériaux MToon et les
  // blendshapes. C'est la méthode officielle avec three-vrm v3.
  const gltf = useGLTF(MODEL_URL, false, false, extendLoader)
  const { camera, pointer } = useThree()
  const controls = useThree((state) => state.controls)
  const blinkState = useRef({ nextBlink: 2.5, start: -1 })
  const hairMapsRef = useRef(new Map())

  const vrm = useMemo(() => {
    const instance = gltf.userData.vrm
    if (!instance) return null
    // La correction d'orientation ne concerne que les anciens modèles VRM 0.x.
    // Seed-san est en VRM 1.0 : l'appliquer provoquerait une erreur.
    if (instance.meta?.metaVersion === '0') {
      VRMUtils.rotateVRM0(instance)
    }
    instance.scene.traverse((object) => {
      if (object.isMesh) object.frustumCulled = false
    })
    return instance
  }, [gltf])

  /**
   * Cadrage automatique : on cadre la tête, pas la boîte englobante.
   *
   * Seed-san a un bras robotique déployé (x jusqu'à ~1,2 m) et une longue
   * queue de cheveux. Une boîte Box3.setFromObject(vrm.scene) est donc bien
   * plus large que le torse : son centre tombe sur le bras et la caméra
   * montre les mains au lieu du visage. L'os `head` est une référence
   * anatomique stable, indépendante des accessoires.
   */
  useEffect(() => {
    if (!vrm) return

    vrm.scene.updateWorldMatrix(true, true)
    const headBone = vrm.humanoid?.getNormalizedBoneNode('head')
    const headPosition = new THREE.Vector3()
    if (headBone) headBone.getWorldPosition(headPosition)

    // Repli pour Seed-san si l'os est absent ou hors d'une plage plausible.
    const valid =
      Number.isFinite(headPosition.x) &&
      Number.isFinite(headPosition.y) &&
      Number.isFinite(headPosition.z) &&
      headPosition.y > 0.3 &&
      headPosition.y < 4
    if (!valid) headPosition.set(0, 1.42, 0)

    // On vise sous les yeux pour laisser apparaître les épaules.
    const focus = new THREE.Vector3(
      headPosition.x,
      headPosition.y - 0.14,
      headPosition.z,
    )
    const distance = 1.55

    camera.position.set(focus.x, focus.y + 0.06, focus.z + distance)
    camera.lookAt(focus)
    camera.updateProjectionMatrix()

    if (controls) {
      controls.target.copy(focus)
      controls.update()
    }
  }, [vrm, camera, controls])

  /**
   * Pose de repos. Seed-san est livrée en T-pose : on abaisse les bras pour
   * obtenir une posture naturelle. Ces angles restent doux afin de garder
   * le modèle crédible pendant la parole.
   */
  useEffect(() => {
    if (!vrm?.humanoid) return
    const left = vrm.humanoid.getNormalizedBoneNode('leftUpperArm')
    const right = vrm.humanoid.getNormalizedBoneNode('rightUpperArm')
    const leftForearm = vrm.humanoid.getNormalizedBoneNode('leftLowerArm')
    const rightForearm = vrm.humanoid.getNormalizedBoneNode('rightLowerArm')

    // Les axes locaux du squelette VRM sont inversés par rapport à l'axe
    // monde : une rotation positive lève le bras gauche.
    if (left) left.rotation.z = -1.02
    if (right) right.rotation.z = 1.02
    if (leftForearm) leftForearm.rotation.z = -0.12
    if (rightForearm) rightForearm.rotation.z = 0.12

    // Seed-san porte aussi un bras robotique fixé au sac à dos. À l'état
    // brut il pointe au-dessus de l'épaule : on l'abaisse pour dégager le
    // visage sans retirer cet accessoire du modèle officiel.
    const roboPole = vrm.scene.getObjectByName('robo_root_pole')
    if (roboPole) roboPole.rotation.z = 1.0
  }, [vrm])

  /**
   * Personnalisation : couleurs des vêtements et des cheveux, et affichage
   * du bras robotique. On ne touche ni à la peau ni aux yeux : ces matériaux
   * sont partagés avec le visage et sont déjà texturés.
   */
  useEffect(() => {
    if (!vrm) return

    const outfitMaterials = new Set([
      'huku_bake', 'wear_metal', 'armgear_plastic',
      'backpack_plastic', 'backpack_metal',
    ])

    vrm.scene.traverse((object) => {
      if (!object.isMesh) return

      if (object.name === 'robo_arm') {
        object.visible = style.roboArm !== false
      }

      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((material) => {
        if (!material?.color) return
        if (object.name === 'hair' || object.name === 'hair_tail') {
          if (material.name === 'hair') {
            if (!hairMapsRef.current.has(material)) {
              hairMapsRef.current.set(material, material.map)
            }
            const hairColor = style.hair || '#ffffff'
            if (hairColor === '#ffffff') {
              // On restaure la texture d'origine pour retrouver le noir naturel.
              material.map = hairMapsRef.current.get(material)
              material.color.set('#ffffff')
            } else {
              // Une texture noire multipliée reste noire : on la retire pour
              // que la couleur choisie soit réellement visible.
              material.map = null
              material.color.set(hairColor)
            }
            material.needsUpdate = true
          }
        } else if (outfitMaterials.has(material.name)) {
          material.color.set(style.outfit || '#ffffff')
        }
      })
    })
  }, [vrm, style])

  useFrame(({ clock }, delta) => {
    if (!vrm) return
    const time = clock.getElapsedTime()
    vrm.update(delta)

    // Niveau audio partagé avec le hook useSpeechAvatar. On lit un ref et
    // non un state React : sinon on déclencherait 60 rendus par seconde.
    const speech = speechRef?.current
    const level = speech?.level ?? 0
    const talking = Boolean(speech?.source) && level > 0.01

    // --- Respiration, balancement idle et micro-sauts quand il parle ---
    vrm.scene.position.y = Math.sin(time * 1.7) * 0.004 + level * 0.006
    vrm.scene.rotation.z = Math.sin(time * 0.8) * 0.006 + (talking ? Math.sin(time * 5) * 0.008 : 0)

    // --- Clignement automatique ---
    const blink = blinkState.current
    if (blink.start < 0 && time > blink.nextBlink) blink.start = time
    let blinkValue = 0
    if (blink.start >= 0) {
      const phase = (time - blink.start) / 0.16
      if (phase >= 1) {
        blink.start = -1
        blink.nextBlink = time + 3 + Math.random() * 2.5
      } else {
        blinkValue = Math.sin(phase * Math.PI)
      }
    }
    vrm.expressionManager?.setValue('blink', blinkValue)

    // --- Expression choisie par les boutons ---
    Object.entries(EXPRESSIONS).forEach(([name, blendshape]) => {
      if (name === 'neutral' || !blendshape) return
      const target = expression === name ? 0.8 : 0
      const current = vrm.expressionManager.getExpression(blendshape)
      const value = (current?.weight ?? 0) + (target - (current?.weight ?? 0)) * 0.12
      vrm.expressionManager.setValue(blendshape, value)
    })

    // --- Lip sync réel : les 5 voyelles du VRM suivent le signal audio ---
    const manager = vrm.expressionManager
    if (manager) {
      MOUTH_EXPRESSIONS.forEach((name) => manager.setValue(name, 0))
      if (talking) {
        const vowel = MOUTH_EXPRESSIONS.includes(speech.vowel) ? speech.vowel : 'aa'
        manager.setValue(vowel, Math.min(1, level * 1.25))
        // Le VRM « oh/ou » n'ouvre presque pas la mâchoire : on ajoute un peu
        // de « aa » pour que le mouvement reste visible à l'écran.
        if (vowel !== 'aa') {
          manager.setValue('aa', Math.min(0.55, level * 0.55))
        }
        // Une voyelle voisine légèrement décalée rend le mouvement moins
        // mécanique que l'ouverture d'une seule bouche.
        const neighbor = MOUTH_EXPRESSIONS[(MOUTH_EXPRESSIONS.indexOf(vowel) + 2) % MOUTH_EXPRESSIONS.length]
        manager.setValue(neighbor, Math.min(0.35, level * 0.3))
      }
    }

    // --- Tête suit le curseur + hochement léger pendant la parole ---
    // Attention : les noms d'os VRM sont en minuscules (`head`, pas `Head`).
    const head = vrm.humanoid?.getNormalizedBoneNode('head')
    if (head) {
      const targetY = pointer.x * 0.2 + (talking ? Math.sin(time * 7) * 0.022 : 0)
      const targetX = -pointer.y * 0.12 + (talking ? -0.015 + Math.sin(time * 5) * 0.012 : 0)
      head.rotation.y += (targetY - head.rotation.y) * 0.06
      head.rotation.x += (targetX - head.rotation.x) * 0.06
      head.rotation.z = Math.sin(time * 0.6) * 0.015
    }

    // --- Yeux suivent la caméra ---
    // En VRM 1.0, `lookAt.target` n'existe pas toujours : on protège l'appel.
    if (vrm.lookAt) {
      vrm.lookAt.target?.reset?.()
      vrm.lookAt.lookAt(camera.position)
    }
  })

  return vrm ? <primitive object={vrm.scene} /> : <LoadingAvatar />
}

function LoadingAvatar() {
  return (
    <mesh>
      <sphereGeometry args={[0.45, 32, 32]} />
      <meshStandardMaterial color="#6d8bff" wireframe />
    </mesh>
  )
}

/**
 * Scène complète, avec lumières et contrôles.
 * `expression` : neutral | happy | thinking | surprised
 * `speechRef`  : ref partagée avec useSpeechAvatar, lue à chaque frame pour
 *                animer la bouche sans provoquer de rendu React.
 * `style`      : { outfit, hair, roboArm } — personnalisation de l'avatar.
 */
export default function AvatarStage({ expression = 'neutral', speechRef, style }) {
  const look = style || { outfit: '#ffffff', hair: '#ffffff', roboArm: true }

  return (
    <div className="avatar-stage" aria-label="Avatar 3D animé">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [0, 1.34, 1.6], fov: 32, near: 0.01, far: 100 }}
        gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}
        onCreated={({ camera }) => camera.lookAt(0, 1.28, 0)}
      >
        <ambientLight intensity={1.4} />
        <directionalLight
          position={[3, 5, 4]}
          intensity={2.2}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <directionalLight position={[-3, 2, 1]} intensity={0.6} color="#7fa0ff" />

        <Suspense fallback={<LoadingAvatar />}>
          <AvatarModel expression={expression} speechRef={speechRef} style={look} />
        </Suspense>

        <ContactShadows
          position={[0, 0, 0]}
          opacity={0.4}
          scale={5}
          blur={2.8}
          far={4}
          color="#02040a"
        />

        <OrbitControls
          makeDefault
          target={[0, 1.28, 0]}
          enablePan={false}
          enableZoom={false}
          minPolarAngle={Math.PI / 3}
          maxPolarAngle={Math.PI / 1.9}
          minAzimuthAngle={-0.6}
          maxAzimuthAngle={0.6}
        />
      </Canvas>
    </div>
  )
}

// Préchargement : le fichier est demandé dès l'ouverture de l'application,
// pas au premier rendu du composant. On réutilise la MÊME configuration de
// loader que le composant (voir `extendLoader`).
useGLTF.preload(MODEL_URL, false, false, extendLoader)
