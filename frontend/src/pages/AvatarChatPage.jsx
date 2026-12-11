import { useRef, useState } from 'react'
import AvatarStage from '../avatar/AvatarStage'
import ChatPage from './ChatPage'

/**
 * Page de chat avec avatar 3D.
 *
 * L'avatar et la conversation sont côte à côte sur grand écran, empilés sur
 * mobile. Les boutons changent réellement les blendshapes du modèle VRM.
 */

const EXPRESSION_OPTIONS = [
  { value: 'neutral', label: 'Neutre' },
  { value: 'happy', label: 'Sourire' },
  { value: 'thinking', label: 'Réflexion' },
  { value: 'surprised', label: 'Surprise' },
]

export default function AvatarChatPage() {
  const [expression, setExpression] = useState('neutral')

  // Niveau audio partagé : écrit par le chat, lu par AvatarStage à 60 fps.
  const speechRef = useRef({ level: 0, vowel: 'aa', source: null })

  return (
    <div className="avatar-chat">
      <aside className="avatar-chat__panel">
        <AvatarStage expression={expression} speechRef={speechRef} />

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
