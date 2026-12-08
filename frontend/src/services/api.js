/**
 * Client HTTP de l'API AI Avatar.
 *
 * Toutes les requêtes vers le backend passent par ce fichier : un seul endroit
 * à modifier si l'URL de l'API ou l'authentification change (ajout du token JWT
 * en Phase 04).
 *
 * `import.meta.env.VITE_API_BASE_URL` est fourni par Vite depuis frontend/.env.
 * Par défaut on utilise une URL relative (`/api/v1`) : le navigateur appelle la
 * même origine, et le proxy de développement relaie vers FastAPI.
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

/** Erreur applicative, porteuse du code HTTP pour un affichage précis. */
export class ApiError extends Error {
  constructor(message, status, options) {
    // `options.cause` (ES2022) conserve l'erreur d'origine pour le débogage.
    super(message, options)
    this.name = 'ApiError'
    this.status = status
  }
}

/**
 * Effectue une requête JSON et renvoie la réponse désérialisée.
 * @param {string} path - chemin relatif, ex. "/health"
 * @param {object} [options] - options fetch (method, body, headers, signal)
 */
async function request(path, options = {}) {
  const { headers, ...rest } = options

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: { Accept: 'application/json', ...headers },
      ...rest,
    })
  } catch (cause) {
    // Échec réseau : serveur éteint, mauvaise URL, pas de connexion.
    // On ne masque pas l'erreur d'origine (utile pour le débogage).
    throw new ApiError("Impossible de joindre l'API. Le backend est-il démarré ?", 0, { cause })
  }

  if (!response.ok) {
    throw new ApiError(`L'API a répondu avec le code ${response.status}.`, response.status)
  }

  return response.json()
}

/**
 * Récupère l'état de santé réel du backend.
 * @param {AbortSignal} [signal] - permet d'annuler la requête (démontage du composant)
 */
export function fetchHealth(signal) {
  return request('/health', { signal })
}

export { API_BASE_URL }
