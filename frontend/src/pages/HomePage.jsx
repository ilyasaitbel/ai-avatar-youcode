import { Link } from 'react-router-dom'
import StatusCard from '../components/StatusCard'
import PhaseList from '../components/PhaseList'
import { useAuth } from '../context/AuthContext'

/**
 * Page d'accueil publique.
 *
 * Elle présente le produit, prouve que le backend répond, et donne accès aux
 * deux parcours principaux : discuter ou gérer les documents.
 */
export default function HomePage() {
  const { user } = useAuth()

  return (
    <>
      <section className="hero">
        <span className="hero__eyebrow">Projet de fin de formation · YouCode</span>
        <h1 className="hero__title">
          Un assistant qui <em>parle</em>, écoute et connaît vos documents.
        </h1>
        <p className="hero__subtitle">
          AI Avatar est un assistant virtuel d'entreprise : il répond à partir des
          documents officiels de votre société, affiche ses sources, et annonce clairement
          quand il ne trouve pas l'information. Français, anglais, arabe.
        </p>

        <div className="hero__actions">
          <Link className="button button--primary" to={user ? '/chat' : '/register'}>
            {user ? 'Ouvrir le chat' : 'Essayer maintenant'}
          </Link>
          <Link className="button" to={user ? '/documents' : '/login'}>
            {user ? 'Gérer les documents' : "J'ai déjà un compte"}
          </Link>
        </div>
      </section>

      <div className="grid grid--2">
        <StatusCard />
        <PhaseList />
      </div>
    </>
  )
}
