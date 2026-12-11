import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import DocumentsPage from './pages/DocumentsPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import StatsPage from './pages/StatsPage'

// L'avatar 3D est lourd (Three.js) : on ne le charge que lorsque l'utilisateur
// ouvre le chat, pas sur la page d'accueil.
const AvatarChatPage = lazy(() => import('./pages/AvatarChatPage'))

/**
 * Composant racine : définition des routes de l'application.
 *
 * Les routes sous `<ProtectedRoute />` ne sont accessibles qu'avec un jeton
 * valide ; les autres sont publiques.
 */
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route element={<ProtectedRoute />}>
              <Route
                path="/chat"
                element={
                  <Suspense fallback={<p className="card__hint">Chargement de l’avatar…</p>}>
                    <AvatarChatPage />
                  </Suspense>
                }
              />
              <Route path="/documents" element={<DocumentsPage />} />
              <Route path="/stats" element={<StatsPage />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
