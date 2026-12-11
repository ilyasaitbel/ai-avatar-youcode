import { useEffect, useRef, useState } from 'react'
import AvatarStage from '../avatar/AvatarStage'
import ChatPage from './ChatPage'
import { getAvatarStyle, setAvatarStyle } from '../services/settings'

/**
 * Page de chat avec avatar 3D.
 *
 * L'avatar et la conversation sont côte à côte sur grand écran, empilés sur
 * mobile. Les boutons changent réellement les blendshapes du modèle VRM et
 * les couleurs des matériaux ; les choix sont conservés dans le navigateur.
 */

const EXPRESSION_OPTIONS = [
  { value: 'neutral', label: 'Neutre' },
  { value: 'happy', label: 'Sourire' },
  { value: 'thinking', label: 'Réflexion' },
  { value: 'surprised', label: 'Surprise' },
  { value: 'angry', label: 'Colère' },
  { value: 'wink', label: 'Clin d’œil' },
]

const OUTFIT_COLORS = [
  { value: '#ffffff', label: 'Blanc' },
  { value: '#6d8bff', label: 'Bleu' },
  { value: '#ef6d7f', label: 'Rose' },
  { value: '#2ec4a6', label: 'Vert' },
  { value: '#f5b942', label: 'Or' },
  { value: '#8b5cf6', label: 'Violet' },
]

const HAIR_COLORS = [
  { value: '#ffffff', label: 'Naturel' },
  { value: '#4a3428', label: 'Châtain' },
  { value: '#d8b45a', label: 'Blond' },
  { value: '#c94f5c', label: 'Rouge' },
  { value: '#5b6ee1', label: 'Bleu' },
]

export default function AvatarChatPage() {
  const [expression, setExpression] = useState('neutral')
  const [style, setStyle] = useState(getAvatarStyle)

  // Niveau audio partagé : écrit par le chat, lu par AvatarStage à 60 fps.
  const speechRef = useRef({ level: 0, vowel: 'aa', source: null })

  useEffect(() => {
    setAvatarStyle(style)
  }, [style])

  function updateStyle(field, value) {
    setStyle((previous) => ({ ...previous, [field]: value }))
  }

  return (
    <div className="avatar-chat">
      <aside className="avatar-chat__panel">
        <AvatarStage expression={expression} speechRef={speechRef} style={style} />

        <div className="avatar-expressions" role="group" aria-label="Expression de l'avatar">
          {EXPRESSION_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`button ${expression === option.value ? 'button--primary' : ''}`}
              aria-pressed={expression === option.value}
              onClick={() => setExpression(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <details className="avatar-customizer">
          <summary>Personnaliser l'avatar</summary>

          <div className="avatar-customizer__group">
            <span className="label">Tenue</span>
            <div className="avatar-customizer__colors">
              {OUTFIT_COLORS.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  className={`swatch ${style.outfit === color.value ? 'swatch--active' : ''}`}
                  style={{ backgroundColor: color.value }}
                  title={color.label}
                  aria-label={`Tenue ${color.label}`}
                  aria-pressed={style.outfit === color.value}
                  onClick={() => updateStyle('outfit', color.value)}
                />
              ))}
            </div>
          </div>

          <div className="avatar-customizer__group">
            <span className="label">Cheveux</span>
            <div className="avatar-customizer__colors">
              {HAIR_COLORS.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  className={`swatch ${style.hair === color.value ? 'swatch--active' : ''}`}
                  style={{ backgroundColor: color.value }}
                  title={color.label}
                  aria-label={`Cheveux ${color.label}`}
                  aria-pressed={style.hair === color.value}
                  onClick={() => updateStyle('hair', color.value)}
                />
              ))}
            </div>
          </div>

          <label className="avatar-customizer__toggle">
            <input
              type="checkbox"
              checked={style.roboArm !== false}
              onChange={(event) => updateStyle('roboArm', event.target.checked)}
            />
            Afficher le bras robotique
          </label>
        </details>

        <p className="card__hint avatar-chat__hint">
          L'avatar vous regarde, cligne des yeux et bouge la bouche pendant la
          lecture de la réponse ou quand vous parlez au micro.
        </p>
      </aside>

      <div className="avatar-chat__conversation">
        <ChatPage speechRef={speechRef} />
      </div>
    </div>
  )
}
