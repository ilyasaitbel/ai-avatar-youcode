import { useEffect, useRef, useState } from 'react'
import * as api from '../services/api'

/**
 * Page de chat.
 *
 * Chaque réponse affiche :
 * - le texte généré ;
 * - le fournisseur utilisé (LLM ou mode « extraits » sans LLM) ;
 * - les sources exactes (document, page, score de pertinence).
 *
 * Afficher les sources n'est pas décoratif : c'est ce qui permet à
 * l'utilisateur de vérifier l'information, et c'est le principe même du RAG.
 */

const LANGUAGES = [
  { value: '', label: 'Détection auto' },
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
  { value: 'ar', label: 'العربية' },
]

const PROVIDER_LABELS = {
  extractive: 'Extraits de documents (sans LLM)',
}

export default function ChatPage() {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [language, setLanguage] = useState('')
  const [conversationId, setConversationId] = useState(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const endOfMessages = useRef(null)

  // On reste en bas de la conversation après chaque nouveau message.
  useEffect(() => {
    endOfMessages.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending])

  async function handleSubmit(event) {
    event.preventDefault()
    const text = input.trim()
    if (!text || sending) return

    setError('')
    setMessages((previous) => [...previous, { role: 'user', content: text }])
    setInput('')
    setSending(true)

    try {
      const response = await api.sendMessage({
        message: text,
        conversation_id: conversationId,
        language: language || null,
      })
      setConversationId(response.conversation_id)
      setMessages((previous) => [
        ...previous,
        {
          role: 'assistant',
          content: response.answer,
          sources: response.sources,
          provider: response.provider,
          latency: response.latency_ms,
          language: response.language,
        },
      ])
    } catch (apiError) {
      setError(apiError.message)
      // On retire la question optimiste : elle n'a pas été enregistrée.
      setMessages((previous) => previous.slice(0, -1))
      setInput(text)
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="chat">
      <div className="chat__header">
        <div>
          <h1 className="card__title">Conversation</h1>
          <p className="card__hint">
            L'assistant répond uniquement à partir des documents de votre entreprise.
          </p>
        </div>

        <label className="chat__langue">
          <span className="label" style={{ margin: 0 }}>
            Langue
          </span>
          <select
            className="input"
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
          >
            {LANGUAGES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="chat__messages" aria-live="polite">
        {messages.length === 0 && !sending && (
          <p className="chat__empty">
            Posez une question, par exemple : « Quels sont vos horaires d'ouverture ? »
            <br />
            <span className="card__hint">
              Astuce : importez d'abord un document dans l'onglet Documents.
            </span>
          </p>
        )}

        {messages.map((message, index) => (
          <article
            key={`${message.role}-${index}`}
            className={`bubble ${message.role === 'user' ? 'bubble--user' : 'bubble--assistant'}`}
          >
            <header className="bubble__meta">
              <span>{message.role === 'user' ? 'Vous' : 'AI Avatar'}</span>
              {message.provider && (
                <span className="badge">
                  {PROVIDER_LABELS[message.provider] || message.provider}
                </span>
              )}
              {typeof message.latency === 'number' && (
                <span className="badge">{message.latency} ms</span>
              )}
            </header>

            <p className="bubble__text">{message.content}</p>

            {message.sources?.length > 0 && (
              <div className="sources">
                <span className="sources__title">Sources</span>
                <ul className="sources__list">
                  {message.sources.map((source, sourceIndex) => (
                    <li key={`${source.document}-${sourceIndex}`}>
                      {source.document}
                      {source.page ? ` — page ${source.page}` : ''}
                      <span className="sources__score">
                        {Math.round(source.score * 100)} %
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        ))}

        {sending && (
          <article className="bubble bubble--assistant">
            <p className="bubble__text">Recherche dans les documents…</p>
          </article>
        )}

        <div ref={endOfMessages} />
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <form className="chat__form" onSubmit={handleSubmit}>
        <label className="sr-only" htmlFor="question">
          Votre question
        </label>
        <textarea
          id="question"
          className="input chat__input"
          rows={2}
          placeholder="Écrivez votre question…"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            // Entrée envoie, Maj+Entrée passe à la ligne.
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              handleSubmit(event)
            }
          }}
        />
        <button type="submit" className="button button--primary" disabled={sending || !input.trim()}>
          {sending ? 'Envoi…' : 'Envoyer'}
        </button>
      </form>
    </section>
  )
}
