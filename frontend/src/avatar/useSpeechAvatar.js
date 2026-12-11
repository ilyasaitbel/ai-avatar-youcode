import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

/**
 * Moteur vocal de l'avatar.
 *
 * Deux sources audio alimentent le même `speechRef` :
 * 1. La synthèse vocale du navigateur (Web Speech API) pour la voix de
 *    l'assistant. Les événements `boundary` (début de mot) déclenchent une
 *    ouverture de bouche ; un oscillateur de secours assure un mouvement
 *    même si le navigateur ne fournit pas ces événements.
 * 2. Le microphone (Web Audio AnalyserNode) quand l'utilisateur parle.
 *    Le niveau RMS réel du signal pilote alors directement les blendshapes.
 *
 * Pourquoi un ref et pas un state ? La bouche doit être mise à jour à 60 fps.
 * Passer par React provoquerait un rendu complet à chaque image.
 *
 * Aucune clé API ni service externe n'est nécessaire : tout passe par le
 * navigateur. La reconnaissance vocale est disponible sur Chrome/Edge.
 */

export const FALLBACK_VOWELS = ['aa', 'ee', 'ih', 'oh', 'ou']

const VOWEL_MAP = {
  a: 'aa',
  à: 'aa',
  â: 'aa',
  ä: 'aa',
  e: 'ee',
  é: 'ee',
  è: 'ee',
  ê: 'ee',
  i: 'ih',
  î: 'ih',
  ï: 'ih',
  o: 'oh',
  ô: 'oh',
  u: 'ou',
  ù: 'ou',
  û: 'ou',
}

/** Code BCP 47 attendu par speechSynthesis / SpeechRecognition. */
export function mapLanguageToBCP47(language) {
  if (!language) return 'fr-FR'
  const value = String(language).toLowerCase().replace('_', '-')
  if (value.startsWith('fr')) return 'fr-FR'
  if (value.startsWith('en')) return 'en-US'
  if (value.startsWith('ar')) return 'ar-SA'
  return value
}

/** Associe un caractère à la voyelle VRM la plus proche. */
export function vowelForChar(char) {
  return VOWEL_MAP[String(char || '').toLowerCase()] || null
}

/**
 * Choisit la voyelle à afficher au début d'un mot.
 * On regarde les caractères suivants pour que la bouche « forme » le son.
 */
export function pickVowel(text, index = 0) {
  const characters = String(text || '')
  for (let offset = 0; offset < Math.min(32, characters.length); offset += 1) {
    const vowel = vowelForChar(characters[index + offset])
    if (vowel) return vowel
  }
  return FALLBACK_VOWELS[Math.abs(index) % FALLBACK_VOWELS.length]
}

/**
 * Découpe un long texte en segments que speechSynthesis accepte partout.
 * Chrome coupe en effet les énoncés de plus de ~15 secondes.
 */
export function chunkTextForSpeech(text, maxLength = 180) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  if (!clean) return []

  const sentences = clean.match(/[^.!?。！？]+[.!?。！？]?/g) || [clean]
  const chunks = []
  let current = ''

  sentences.forEach((sentence) => {
    const part = sentence.trim()
    if (!part) return
    if (current && current.length + part.length + 1 <= maxLength) {
      current = `${current} ${part}`
      return
    }
    if (current) chunks.push(current)
    current = part.length > maxLength ? part.slice(0, maxLength) : part
  })
  if (current) chunks.push(current)
  return chunks
}

export function useSpeechAvatar({ speechRef, onTranscript, language = 'fr' } = {}) {
  const fallbackRef = useRef({ level: 0, vowel: 'aa', source: null })
  const levelRef = speechRef || fallbackRef

  const [speaking, setSpeaking] = useState(false)
  const [listening, setListening] = useState(false)
  const [voiceEnabled, setVoiceEnabled] = useState(true)
  const [status, setStatus] = useState('')

  const ttsAvailable =
    typeof window !== 'undefined' && 'speechSynthesis' in window
  const SpeechRecognitionClass =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null
  const recognitionAvailable = Boolean(SpeechRecognitionClass)

  const languageRef = useRef(language)
  const voiceEnabledRef = useRef(voiceEnabled)
  const queueRef = useRef([])
  const rafRef = useRef(0)
  const boundaryRef = useRef({ at: 0, duration: 220, vowel: 'aa' })
  const micRef = useRef(null)
  const recognitionRef = useRef(null)
  const onTranscriptRef = useRef(onTranscript)

  useEffect(() => {
    languageRef.current = language
  }, [language])
  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled
  }, [voiceEnabled])
  useEffect(() => {
    onTranscriptRef.current = onTranscript
  }, [onTranscript])

  /** Remet la bouche au repos après une synthèse. */
  const finish = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
    }
    if (levelRef.current.source === 'tts') {
      levelRef.current.level = 0
      levelRef.current.source = null
    }
    setSpeaking(false)
  }, [levelRef])

  /** Enveloppe de bouche : pic sur chaque mot, puis micro-mouvement. */
  const animateMouth = useCallback(function animateMouth() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const elapsed = now - boundaryRef.current.at
    if (elapsed >= 0 && elapsed < boundaryRef.current.duration) {
      levelRef.current.level =
        Math.sin((elapsed / boundaryRef.current.duration) * Math.PI) * 0.95
    } else {
      levelRef.current.level = 0.06 + Math.abs(Math.sin(now / 140)) * 0.12
    }
    levelRef.current.vowel = boundaryRef.current.vowel
    rafRef.current = requestAnimationFrame(animateMouth)
  }, [levelRef])

  /** Énonce le segment suivant, puis enchaîne. */
  const speakNext = useCallback(function speakNext() {
    if (!queueRef.current.length) {
      finish()
      return
    }

    const chunk = queueRef.current.shift()
    const utterance = new SpeechSynthesisUtterance(chunk)
    const code = mapLanguageToBCP47(languageRef.current)
    utterance.lang = code
    utterance.rate = 0.98
    utterance.pitch = 1.04

    const voices = window.speechSynthesis.getVoices() || []
    const voice =
      voices.find((item) => item.lang.toLowerCase().replace('_', '-') === code.toLowerCase()) ||
      voices.find((item) => item.lang.toLowerCase().startsWith(code.slice(0, 2)))
    if (voice) utterance.voice = voice

    utterance.onboundary = (event) => {
      boundaryRef.current = {
        at: typeof performance !== 'undefined' ? performance.now() : Date.now(),
        duration: 150 + Math.random() * 130,
        vowel: pickVowel(chunk, event.charIndex || 0),
      }
      if (!rafRef.current) rafRef.current = requestAnimationFrame(animateMouth)
    }
    utterance.onend = () => speakNext()
    utterance.onerror = () => finish()

    window.speechSynthesis.speak(utterance)
  }, [animateMouth, finish])

  const speak = useCallback(
    (text, spokenLanguage) => {
      if (!ttsAvailable || !voiceEnabledRef.current) return false
      const chunks = chunkTextForSpeech(text)
      if (!chunks.length) return false

      window.speechSynthesis.cancel()
      if (spokenLanguage) languageRef.current = spokenLanguage
      queueRef.current = chunks
      levelRef.current.source = 'tts'
      levelRef.current.level = 0
      boundaryRef.current.at =
        typeof performance !== 'undefined' ? performance.now() : Date.now()
      if (!rafRef.current) rafRef.current = requestAnimationFrame(animateMouth)
      setSpeaking(true)
      speakNext()
      return true
    },
    [animateMouth, levelRef, speakNext, ttsAvailable],
  )

  const stopSpeaking = useCallback(() => {
    queueRef.current = []
    if (ttsAvailable) window.speechSynthesis.cancel()
    finish()
  }, [finish, ttsAvailable])

  // --- Microphone: real RMS level from the audio signal -----------------
  const stopMicAnalysis = useCallback(() => {
    const mic = micRef.current
    if (!mic) return
    cancelAnimationFrame(mic.raf)
    mic.stream.getTracks().forEach((track) => track.stop())
    mic.context.close?.()
    micRef.current = null
    if (levelRef.current.source === 'mic') {
      levelRef.current.level = 0
      levelRef.current.source = null
    }
  }, [levelRef])

  const startMicAnalysis = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return false
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      const context = new AudioContextClass()
      const source = context.createMediaStreamSource(stream)
      const analyser = context.createAnalyser()
      analyser.fftSize = 512
      analyser.smoothingTimeConstant = 0.75
      source.connect(analyser)

      const mic = {
        stream,
        context,
        source,
        analyser,
        data: new Uint8Array(analyser.fftSize),
        raf: 0,
      }
      micRef.current = mic

      const tick = () => {
        analyser.getByteTimeDomainData(mic.data)
        let sum = 0
        for (let index = 0; index < mic.data.length; index += 1) {
          const sample = (mic.data[index] - 128) / 128
          sum += sample * sample
        }
        const rms = Math.sqrt(sum / mic.data.length)
        levelRef.current.source = 'mic'
        levelRef.current.level = Math.min(1, rms * 8)
        levelRef.current.vowel = rms > 0.14 ? 'aa' : 'ee'
        mic.raf = requestAnimationFrame(tick)
      }
      tick()
      return true
    } catch (error) {
      setStatus('Micro inaccessible : autorisez son usage dans le navigateur.')
      return false
    }
  }, [levelRef])

  const stopListening = useCallback(() => {
    const recognition = recognitionRef.current
    recognitionRef.current = null
    if (recognition) {
      try {
        recognition.stop()
      } catch (error) {
        // Déjà arrêté : on ignore.
      }
    }
    stopMicAnalysis()
    setListening(false)
  }, [stopMicAnalysis])

  const startListening = useCallback(async () => {
    if (!recognitionAvailable) {
      setStatus('Reconnaissance vocale indisponible : utilisez Chrome ou Edge.')
      return false
    }

    stopSpeaking()
    const recognition = new SpeechRecognitionClass()
    recognition.lang = mapLanguageToBCP47(languageRef.current)
    recognition.continuous = false
    recognition.interimResults = true
    recognition.maxAlternatives = 1

    recognition.onresult = (event) => {
      let transcript = ''
      for (let index = 0; index < event.results.length; index += 1) {
        transcript += event.results[index][0].transcript
      }
      onTranscriptRef.current?.(transcript.trim())
    }
    recognition.onerror = (event) => {
      const messages = {
        'not-allowed': 'Accès au micro refusé. Autorisez-le dans le navigateur.',
        'no-speech': 'Aucune voix détectée. Réessayez.',
        network: 'La reconnaissance vocale nécessite une connexion réseau.',
      }
      setStatus(messages[event.error] || `Erreur vocale : ${event.error}`)
    }
    recognition.onend = () => {
      recognitionRef.current = null
      stopMicAnalysis()
      setListening(false)
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
      setListening(true)
      setStatus('Je vous écoute…')
      await startMicAnalysis()
      return true
    } catch (error) {
      recognitionRef.current = null
      setStatus('Impossible de démarrer le micro.')
      return false
    }
  }, [recognitionAvailable, SpeechRecognitionClass, startMicAnalysis, stopMicAnalysis, stopSpeaking])

  // On ne laisse jamais le micro ouvert en quittant la page.
  useEffect(() => () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    const mic = micRef.current
    if (mic) {
      mic.stream.getTracks().forEach((track) => track.stop())
      mic.context.close?.()
    }
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    levelRef.current.level = 0
    levelRef.current.source = null
  }, [levelRef])

  useEffect(() => {
    if (!status) return undefined
    const timer = setTimeout(() => setStatus(''), 5000)
    return () => clearTimeout(timer)
  }, [status])

  const capabilities = useMemo(
    () => ({
      tts: ttsAvailable,
      recognition: recognitionAvailable,
      microphone:
        typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
    }),
    [recognitionAvailable, ttsAvailable],
  )

  return {
    speak,
    stopSpeaking,
    startListening,
    stopListening,
    speaking,
    listening,
    voiceEnabled,
    setVoiceEnabled,
    status,
    capabilities,
  }
}

export default useSpeechAvatar
