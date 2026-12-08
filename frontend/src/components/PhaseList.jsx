/**
 * Liste des 17 phases du projet.
 *
 * Source unique de vérité côté interface : elle reflète l'avancement réel
 * décrit dans docs/ROADMAP.md. On la met à jour à chaque phase validée.
 */

export const PHASES = [
  { id: 1, name: 'GitHub & initialisation', status: 'done' },
  { id: 2, name: 'Analyse & conception (UML)', status: 'next' },
  { id: 3, name: 'Base de données PostgreSQL', status: 'todo' },
  { id: 4, name: 'Backend FastAPI & authentification', status: 'todo' },
  { id: 5, name: 'Frontend React', status: 'todo' },
  { id: 6, name: 'Avatar 3D (VRM)', status: 'todo' },
  { id: 7, name: 'Speech & Lip Sync', status: 'todo' },
  { id: 8, name: 'Machine Learning', status: 'todo' },
  { id: 9, name: 'RAG sur documents', status: 'todo' },
  { id: 10, name: 'Système multi-agents', status: 'todo' },
  { id: 11, name: 'Intégration globale', status: 'todo' },
  { id: 12, name: 'Data Engineering (ETL)', status: 'todo' },
  { id: 13, name: 'Sécurité', status: 'todo' },
  { id: 14, name: 'Tests globaux', status: 'todo' },
  { id: 15, name: 'Docker & MLOps', status: 'todo' },
  { id: 16, name: 'Déploiement', status: 'todo' },
  { id: 17, name: 'Livraison finale', status: 'todo' },
]

const LABELS = {
  done: 'Terminée',
  next: 'Prochaine',
  todo: 'Planifiée',
}

export default function PhaseList() {
  const done = PHASES.filter((phase) => phase.status === 'done').length

  return (
    <section className="card" aria-labelledby="phases-title">
      <div className="card__header">
        <div>
          <h2 className="card__title" id="phases-title">
            Feuille de route
          </h2>
          <p className="card__hint">
            {done} phase{done > 1 ? 's' : ''} validée{done > 1 ? 's' : ''} sur {PHASES.length}
          </p>
        </div>
      </div>

      <ul className="phase-list">
        {PHASES.map((phase) => (
          <li
            key={phase.id}
            className={`phase ${phase.status === 'done' ? 'phase--done' : ''}`}
          >
            <span className="phase__index">{String(phase.id).padStart(2, '0')}</span>
            <span className="phase__name">{phase.name}</span>
            <span className={`badge ${phase.status === 'done' ? 'badge--done' : ''} ${phase.status === 'next' ? 'badge--next' : ''}`}>
              {LABELS[phase.status]}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
