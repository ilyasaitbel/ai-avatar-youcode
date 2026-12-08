import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/global.css'

/**
 * Point d'entrée du frontend.
 * Monte le composant racine dans la div#root de index.html.
 */
const container = document.getElementById('root')

if (!container) {
  throw new Error("Élément #root introuvable dans index.html")
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
