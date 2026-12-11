/**
 * Préférences locales du navigateur.
 *
 * La clé LLM est gardée dans `localStorage` pour la démo : elle évite d'écrire
 * un secret dans un fichier `.env` sur la machine du jury. Pour une mise en
 * production réelle, elle devrait être stockée côté serveur par utilisateur.
 */

const LLM_KEY = 'ai-avatar-llm-key'
const VOICE_KEY = 'ai-avatar-voice'
const STYLE_KEY = 'ai-avatar-style'

export const DEFAULT_STYLE = {
  outfit: '#ffffff',
  hair: '#ffffff',
  roboArm: true,
}

export function getApiKey() {
  try {
    return localStorage.getItem(LLM_KEY) || ''
  } catch {
    return ''
  }
}

export function setApiKey(value) {
  const key = String(value || '').trim()
  if (key) localStorage.setItem(LLM_KEY, key)
  else localStorage.removeItem(LLM_KEY)
  return key
}

export function clearApiKey() {
  localStorage.removeItem(LLM_KEY)
}

export function hasApiKey() {
  return Boolean(getApiKey())
}

export function getVoice() {
  try {
    return localStorage.getItem(VOICE_KEY) || ''
  } catch {
    return ''
  }
}

export function setVoice(voiceId) {
  if (voiceId) localStorage.setItem(VOICE_KEY, voiceId)
  else localStorage.removeItem(VOICE_KEY)
  return voiceId
}

/** Apparence de l'avatar, conservée entre les visites. */
export function getAvatarStyle() {
  try {
    const stored = JSON.parse(localStorage.getItem(STYLE_KEY) || '{}')
    return { ...DEFAULT_STYLE, ...stored }
  } catch {
    return { ...DEFAULT_STYLE }
  }
}

export function setAvatarStyle(style) {
  localStorage.setItem(STYLE_KEY, JSON.stringify(style))
  return style
}
