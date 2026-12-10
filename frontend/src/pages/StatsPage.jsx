import { useEffect, useState } from 'react'
import * as api from '../services/api'

/**
 * Page de statistiques (administrateurs).
 *
 * Toutes les valeurs viennent de l'endpoint `/admin/stats`, qui les calcule en
 * SQL sur les données réelles de l'entreprise. Rien n'est simulé.
 */
export default function StatsPage() {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api
      .fetchStats()
      .then((data) => {
        if (!cancelled) setStats(data)
      })
      .catch((apiError) => {
        if (!cancelled) setError(apiError.message)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (error) {
    return (
      <section className="card">
        <h1 className="card__title">Statistiques</h1>
        <p className="error" role="alert">
          {error}
        </p>
      </section>
    )
  }

  if (!stats) {
    return (
      <section className="card">
        <h1 className="card__title">Statistiques</h1>
        <p className="card__hint">Chargement…</p>
      </section>
    )
  }

  const cards = [
    { label: 'Documents indexés', value: stats.documents.count },
    { label: 'Morceaux (chunks)', value: stats.documents.chunks },
    { label: 'Conversations', value: stats.conversations },
    { label: 'Messages', value: stats.messages },
    { label: 'Latence moyenne', value: `${stats.average_latency_ms} ms` },
  ]

  return (
    <section className="card">
      <div className="card__header">
        <div>
          <h1 className="card__title">Statistiques</h1>
          <p className="card__hint">Utilisation réelle de l'assistant par votre entreprise.</p>
        </div>
      </div>

      <div className="stat-grid">
        {cards.map((card) => (
          <div className="stat" key={card.label}>
            <span className="stat__value">{card.value}</span>
            <span className="stat__label">{card.label}</span>
          </div>
        ))}
      </div>

      <div className="grid grid--2" style={{ marginTop: '1.5rem' }}>
        <div>
          <h2 className="card__title" style={{ fontSize: '0.95rem' }}>
            Langues des conversations
          </h2>
          <ul className="kv-list">
            {Object.entries(stats.languages).map(([language, count]) => (
              <li key={language}>
                <span>{language.toUpperCase()}</span>
                <strong>{count}</strong>
              </li>
            ))}
            {Object.keys(stats.languages).length === 0 && <li>Aucune donnée.</li>}
          </ul>
        </div>

        <div>
          <h2 className="card__title" style={{ fontSize: '0.95rem' }}>
            Moteur de réponse
          </h2>
          <ul className="kv-list">
            {Object.entries(stats.providers).map(([provider, count]) => (
              <li key={provider}>
                <span>{provider === 'extractive' ? 'Extraits (sans LLM)' : provider}</span>
                <strong>{count}</strong>
              </li>
            ))}
            {Object.keys(stats.providers).length === 0 && <li>Aucune donnée.</li>}
          </ul>
        </div>
      </div>
    </section>
  )
}
