import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/**
 * Protège les pages qui nécessitent une connexion.
 *
 * - pendant la vérification du jeton : message d'attente ;
 * - sans utilisateur : redirection vers /login, en mémorisant la page demandée
 *   pour y revenir après connexion.
 */
export default function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <p className="card__hint" role="status">
        Vérification de la session…
      </p>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
