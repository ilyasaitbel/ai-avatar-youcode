import { useCallback, useEffect, useRef, useState } from 'react'
import * as api from '../services/api'
import { clearApiKey, getApiKey, getVoice, hasApiKey, setApiKey, setVoice } from '../services/settings'
import useSpeechAvatar from '../avatar/useSpeechAvatar'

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
 *
 * `speechRef` est fourni par AvatarChatPage : la réponse est lue à voix
 * haute et le même Signal pilote la bouche du modèle 3D (lip sync).
 */

const LANGUAGES = [
  { value: '', label: 'Détection auto' },
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
  { value: 'ar', label: 'العربية' },
]

const PROVIDER_LABELS = {
  extractive: 'Extraits de documents (sans LLM)',
  'needs-llm': 'Clé LLM requise',
  'llm-unavailable': 'LLM indisponible',
}

export default function ChatPage({ speechRef }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [language, setLanguage] = useState('')
  const [mode, setMode] = useState('general')
  const [conversationId, setConversationId] = useState(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [keyInput, setKeyInput] = useState('')
  const [keySet, setKeySet] = useState(hasApiKey())
  const [voices, setVoices] = useState([])
  const [voiceId, setVoiceId] = useState(getVoice())

  const endOfMessages = useRef(null)

  // La dictée vocale remplit le champ : on garde ce texte déjà saisi.
  const handleTranscript = useCallback((text) => {
    if (!text) return
    setInput((previous) => (previous ? `${previous} ${text}` : text))
  }, [])

  function saveKey() {
    const saved = setApiKey(keyInput)
    setKeyInput('')
    setKeySet(Boolean(saved))
    setShowKey(false)
  }

  function removeKey() {
    clearApiKey()
    setKeyInput('')
    setKeySet(false)
  }

  const {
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
  } = useSpeechAvatar({ speechRef, onTranscript: handleTranscript, language, voiceId })

  // Les voix neuronales sont servies par le backend (edge-tts, sans clé).
  useEffect(() => {
    let alive = true
    api.listVoices()
      .then((items) => {
        if (!alive || !Array.isArray(items)) return
        setVoices(items)
        const stored = getVoice()
        const chosen = items.some((item) => item.id === stored)
          ? stored
          : items[0]?.id || ''
        setVoiceId(chosen)
        if (chosen) setVoice(chosen)
      })
      .catch(() => {
        // Sans backend, le repli navigateur reste disponible.
      })
    return () => { alive = false }
  }, [])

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
        mode,
        llm_api_key: getApiKey() || undefined,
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

      // L'avatar « parle » réellement : synthèse vocale + lip sync.
      speak(response.answer, response.language || language || null)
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
            {mode === 'general'
              ? 'Mode général : l’assistant peut répondre à tout (une clé LLM est nécessaire).'
              : 'Mode Entreprise : réponses fondées uniquement sur vos documents, avec sources.'}
          </p>
        </div>

        <div className="chat__controls">
          <label className="chat__langue">
            <span className="label" style={{ margin: 0 }}>
              Mode
            </span>
            <select className="input" value={mode} onChange={(event) => setMode(event.target.value)}>
              <option value="general">Général</option>
              <option value="company">Entreprise</option>
            </select>
          </label>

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

          <button
            type="button"
            className={`button ${keySet ? 'button--primary' : ''}`}
            onClick={() => setShowKey(!showKey)}
            title="Coller une clé Groq ou OpenAI-compatible"
          >
            Clé API {keySet ? '✓' : ''}
          </button>
        </div>
      </div>

      {showKey && (
        <div className="api-key-panel">
          <label className="label" htmlFor="llm-key">Clé LLM (Groq / OpenAI-compatible)</label>
          <div className="api-key-panel__row">
            <input
              id="llm-key"
              className="input"
              type="password"
              autoComplete="off"
              placeholder="gsk_…"
              value={keyInput}
              onChange={(event) => setKeyInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') saveKey()
              }}
            />
            <button type="button" className="button button--primary" onClick={saveKey} disabled={!keyInput.trim()}>
              Enregistrer
            </button>
            {keySet && (
              <button type="button" className="button button--ghost" onClick={removeKey}>
                Supprimer
              </button>
            )}
          </div>
          <p className="card__hint">
            La clé reste dans ce navigateur et n'est envoyée qu'avec la question.
            Créez une clé gratuite sur console.groq.com/keys.
          </p>
        </div>
      )}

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

      <div className="chat__speech" role="group" aria-label="Commandes vocales de l'avatar">
        <button
          type="button"
          className={`button ${listening ? 'button--danger' : ''}`}
          onClick={listening ? stopListening : startListening}
          disabled={!capabilities.recognition}
          title={
            capabilities.recognition
              ? 'Dicter votre question avec le micro'
              : 'Reconnaissance vocale disponible sur Chrome et Edge'
          }
        >
          {listening ? 'Arrêter l’écoute' : 'Parler au micro'}
        </button>

        <button
          type="button"
          className="button"
          onClick={() => setVoiceEnabled(!voiceEnabled)}
          disabled={!capabilities.tts && !capabilities.edge}
          aria-pressed={voiceEnabled}
        >
          Voix {voiceEnabled ? 'activée' : 'désactivée'}
        </button>

        {voices.length > 0 && (
          <label className="chat__langue">
            <span className="label" style={{ margin: 0 }}>Voix</span>
            <select
              className="input"
              value={voiceId}
              onChange={(event) => {
                setVoiceId(event.target.value)
                setVoice(event.target.value)
              }}
            >
              {voices.map((voice) => (
                <option key={voice.id} value={voice.id}>
                  {voice.label}
                </option>
              ))}
            </select>
          </label>
        )}

        {(speaking || listening) && (
          <button type="button" className="button button--ghost" onClick={stopSpeaking}>
            Arrêter la voix
          </button>
        )}
      </div>

      {status && <p className="chat__speech-status">{status}</p>}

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
