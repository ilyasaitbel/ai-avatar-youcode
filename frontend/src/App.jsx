import HomePage from './pages/HomePage'

/**
 * Composant racine de l'application.
 *
 * Il contient la structure commune à toutes les pages : en-tête, zone
 * principale, pied de page. Le routeur (React Router) sera ajouté en Phase 05,
 * quand il y aura plusieurs pages à afficher.
 */
export default function App() {
  return (
    <div className="app">
      <header className="header">
        <div className="header__inner">
          <div className="brand">
            <span className="brand__mark" aria-hidden="true">
              AI
            </span>
            <span className="brand__text">
              <span className="brand__name">AI Avatar</span>
              <span className="brand__tag">Assistant virtuel multilingue</span>
            </span>
          </div>

          <a
            className="button"
            href="https://github.com/ilyasaitbel/ai-avatar-youcode"
            target="_blank"
            rel="noreferrer"
          >
            Code source
          </a>
        </div>
      </header>

      <main className="app__main">
        <HomePage />
      </main>

      <footer className="footer">
        <div className="footer__inner">
          <span>AI Avatar — Ilyas Ait Bel · YouCode</span>
          <span>Phase 01 · socle technique validé</span>
        </div>
      </footer>
    </div>
  )
}
