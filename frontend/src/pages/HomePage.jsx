import StatusCard from '../components/StatusCard'
import PhaseList from '../components/PhaseList'

/**
 * Page d'accueil.
 *
 * En Phase 01, elle sert de tableau de bord technique : elle prouve que le
 * frontend démarre, que le backend répond, et elle rappelle l'avancement.
 * Les pages Chat / Dashboard / Avatar viendront en Phases 05 à 07.
 */
export default function HomePage() {
  return (
    <>
      <section className="hero">
        <span className="hero__eyebrow">Projet de fin de formation · YouCode</span>
        <h1 className="hero__title">
          Un assistant qui <em>parle</em>, écoute et connaît vos documents.
        </h1>
        <p className="hero__subtitle">
          AI Avatar est un assistant virtuel d'entreprise incarné par un avatar 3D de style
          anime. Il comprend le français, l'anglais et l'arabe, répond à la voix, synchronise
          ses lèvres, et s'appuie uniquement sur les documents officiels de l'entreprise pour
          éviter les réponses inventées.
        </p>
      </section>

      <div className="grid grid--2">
        <StatusCard />
        <PhaseList />
      </div>
    </>
  )
}
