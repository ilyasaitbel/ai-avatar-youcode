/**
 * Client HTTP de l'API AI Avatar.
 *
 * Toutes les requêtes passent par ce fichier : un seul endroit à modifier si
 * l'URL de l'API ou la façon de transmettre le jeton change.
 *
 * Le jeton JWT est gardé en mémoire (`authToken`) et rechargé depuis
 * `localStorage` au démarrage : il est ainsi envoyé automatiquement dans
 * l'en-tête `Authorization: Bearer ...` de chaque requête protégée.
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'
const TOKEN_KEY = 'ai-avatar-token'

let authToken = null

export function setAuthToken(token) {
  authToken = token || null
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

export function loadStoredToken() {
  const token = localStorage.getItem(TOKEN_KEY)
  authToken = token
  return token
}

/** Erreur applicative : porte le code HTTP et le message renvoyé par l'API. */
export class ApiError extends Error {
  constructor(message, status, options) {
    super(message, options)
    this.name = 'ApiError'
    this.status = status
  }
}

/**
 * Requête générique.
 * @param {string} path chemin relatif ("/chat")
 * @param {object} options { method, body, isForm, signal }
 */
async function request(path, options = {}) {
  const { method = 'GET', body, isForm = false, signal } = options

  const headers = { Accept: 'application/json' }
  if (authToken) headers.Authorization = `Bearer ${authToken}`

  let payload = body
  if (body && !isForm) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { method, headers, body: payload, signal })
  } catch (cause) {
    throw new ApiError("Impossible de joindre l'API. Le backend est-il démarré ?", 0, { cause })
  }

  if (response.status === 204) return null

  // FastAPI renvoie ses erreurs dans le champ `detail` : on l'affiche tel quel.
  if (!response.ok) {
    let detail = `Erreur ${response.status}.`
    try {
      const data = await response.json()
      if (typeof data.detail === 'string') detail = data.detail
      else if (Array.isArray(data.detail) && data.detail[0]?.msg) detail = data.detail[0].msg
    } catch {
      /* réponse non JSON : on garde le message par défaut */
    }
    throw new ApiError(detail, response.status)
  }

  return response.json()
}

/**
 * Requête binaire (MP3). On garde les mêmes en-têtes et la même gestion
 * d'erreur que `request`, mais on renvoie un ArrayBuffer lisible par Web Audio.
 */
async function requestAudio(path, body) {
  const headers = { Accept: 'audio/mpeg', 'Content-Type': 'application/json' }
  if (authToken) headers.Authorization = `Bearer ${authToken}`

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    })
  } catch (cause) {
    throw new ApiError("Impossible de joindre le service vocal.", 0, { cause })
  }

  if (!response.ok) {
    let detail = `Erreur ${response.status}.`
    try {
      const data = await response.json()
      if (typeof data.detail === 'string') detail = data.detail
    } catch {
      /* réponse non JSON */
    }
    throw new ApiError(detail, response.status)
  }
  return response.arrayBuffer()
}

// --- Système ---
export const fetchHealth = (signal) => request('/health', { signal })

// --- Authentification ---
export const register = (payload) => request('/auth/register', { method: 'POST', body: payload })
export const login = (payload) => request('/auth/login', { method: 'POST', body: payload })
export const fetchMe = () => request('/auth/me')

// --- Documents ---
export const listDocuments = () => request('/documents')
export const deleteDocument = (id) => request(`/documents/${id}`, { method: 'DELETE' })
export const uploadDocument = (file) => {
  const form = new FormData()
  form.append('file', file)
  return request('/documents', { method: 'POST', body: form, isForm: true })
}

// --- Chat ---
export const sendMessage = (payload) => request('/chat', { method: 'POST', body: payload })
export const listConversations = () => request('/conversations')
export const getConversation = (id) => request(`/conversations/${id}`)

// --- Voix neuronales ---
export const listVoices = () => request('/speech/voices')
export const synthesizeSpeech = (payload) => requestAudio('/speech/synthesize', payload)

// --- Administration ---
export const fetchStats = () => request('/admin/stats')

export { API_BASE_URL }
