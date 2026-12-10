import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/**
 * Mise en page commune : en-tête, contenu de la page, pied de page.
 * Les pages sont injectées à la place de <Outlet />.
 */
export default function Layout() {
  const { user, logout, isAdmin } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/')
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header__inner">
          <Link to="/" className="brand" style={{ textDecoration: 'none' }}>
            <span className="brand__mark" aria-hidden="true">
              AI
            </span>
            <span className="brand__text">
              <span className="brand__name">AI Avatar</span>
              <span className="brand__tag">Assistant virtuel multilingue</span>
            </span>
          </Link>

          <nav className="nav" aria-label="Navigation principale">
            {user ? (
              <>
                <NavLink to="/chat" className="nav__link">
                  Chat
                </NavLink>
                <NavLink to="/documents" className="nav__link">
                  Documents
                </NavLink>
                {isAdmin && (
                  <NavLink to="/stats" className="nav__link">
                    Statistiques
                  </NavLink>
                )}
                <span className="nav__user" title={user.email}>
                  {user.full_name}
                </span>
                <button type="button" className="button button--ghost" onClick={handleLogout}>
                  Déconnexion
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className="nav__link">
                  Connexion
                </NavLink>
                <Link to="/register" className="button">
                  Créer un compte
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="app__main">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="footer__inner">
          <span>AI Avatar — Ilyas Ait Bel · YouCode</span>
          <span>Les réponses proviennent uniquement des documents de l'entreprise.</span>
        </div>
      </footer>
    </div>
  )
}
