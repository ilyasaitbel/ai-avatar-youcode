import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchHealth } from '../services/api'

/**
 * Carte d'état du backend.
 *
 * Elle effectue un vrai appel HTTP vers `/api/v1/health` et affiche les
 * valeurs renvoyées par le serveur. Aucune donnée n'est simulée : si le
 * backend est éteint, la carte affiche une erreur explicite.
 */

/** Formate une durée en secondes de façon lisible (ex. "2 min 14 s"). */
function formatUptime(seconds) {
  const total = Math.floor(Number(seconds) || 0)
  if (total < 60) return `${total} s`
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  if (minutes < 60) return `${minutes} min ${rest} s`
  const hours = Math.floor(minutes / 60)
  return `${hours} h ${minutes % 60} min`
}

export default function StatusCard() {
  const [state, setState] = useState({ phase: 'loading', data: null, error: null })
  const [checkedAt, setCheckedAt] = useState(null)

  // Permet d'annuler une requête en cours si le composant est démonté
  // ou si l'utilisateur relance une vérification.
  const controllerRef = useRef(null)

  const check = useCallback(async () => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller

    setState((previous) => ({ ...previous, phase: 'loading', error: null }))

    try {
      const data = await fetchHealth(controller.signal)
      setState({ phase: 'ok', data, error: null })
      setCheckedAt(new Date())
    } catch (error) {
      // Une annulation volontaire n'est pas une erreur à afficher.
      if (error.name === 'AbortError') return
      setState({ phase: 'error', data: null, error: error.message })
      setCheckedAt(new Date())
    }
  }, [])

  useEffect(() => {
    check()
    return () => controllerRef.current?.abort()
  }, [check])

  const { phase, data, error } = state
  const isLoading = phase === 'loading'

  return (
    <section className="card" aria-labelledby="status-title">
      <div className="card__header">
        <div>
          <h2 className="card__title" id="status-title">
            Connexion au backend
          </h2>
          <p className="card__hint">Vérification en direct de l'API FastAPI</p>
        </div>
        <button type="button" className="button" onClick={check} disabled={isLoading}>
          {isLoading ? 'Vérification…' : 'Revérifier'}
        </button>
      </div>

      <div
        className={`status ${phase === 'ok' ? 'status--ok' : ''} ${phase === 'error' ? 'status--error' : ''}`}
        role="status"
        aria-live="polite"
      >
        <span className="status__dot" aria-hidden="true" />
        <div>
          <div className="status__label">
            {isLoading && 'Connexion à l’API…'}
            {phase === 'ok' && 'API connectée'}
            {phase === 'error' && 'API injoignable'}
          </div>
          <div className="status__detail">
            {isLoading && 'En attente de la réponse du serveur.'}
            {phase === 'ok' && 'Le serveur répond et renvoie ses informations réelles.'}
            {phase === 'error' && error}
          </div>
        </div>
      </div>

      {phase === 'ok' && data && (
        <div className="facts">
          <div className="facts__row">
            <span className="facts__key">Application</span>
            <span className="facts__value">{data.app}</span>
          </div>
          <div className="facts__row">
            <span className="facts__key">Version</span>
            <span className="facts__value">{data.version}</span>
          </div>
          <div className="facts__row">
            <span className="facts__key">Environnement</span>
            <span className="facts__value">{data.environment}</span>
          </div>
          <div className="facts__row">
            <span className="facts__key">Python</span>
            <span className="facts__value">{data.python_version}</span>
          </div>
          <div className="facts__row">
            <span className="facts__key">En ligne depuis</span>
            <span className="facts__value">{formatUptime(data.uptime_seconds)}</span>
          </div>
        </div>
      )}

      {checkedAt && (
        <p className="card__hint" style={{ marginTop: '0.75rem' }}>
          Dernière vérification : {checkedAt.toLocaleTimeString('fr-FR')}
        </p>
      )}
    </section>
  )
}
