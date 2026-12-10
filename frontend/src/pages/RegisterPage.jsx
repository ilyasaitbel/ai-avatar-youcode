import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/**
 * Page d'inscription.
 *
 * Le nom d'entreprise détermine l'espace de travail : le premier inscrit sur
 * une entreprise en devient administrateur, les suivants rejoignent l'espace.
 */
export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({ email: '', full_name: '', company_name: '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await register(form)
      navigate('/chat', { replace: true })
    } catch (apiError) {
      setError(apiError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="card auth">
      <h1 className="card__title">Créer un compte</h1>
      <p className="card__hint">
        Le premier compte d'une entreprise en devient administrateur.
      </p>

      <form className="form" onSubmit={handleSubmit}>
        <label className="label" htmlFor="full_name">
          Nom complet
        </label>
        <input
          id="full_name"
          className="input"
          required
          minLength={2}
          value={form.full_name}
          onChange={update('full_name')}
        />

        <label className="label" htmlFor="company_name">
          Entreprise
        </label>
        <input
          id="company_name"
          className="input"
          required
          minLength={2}
          placeholder="ACME Maroc"
          value={form.company_name}
          onChange={update('company_name')}
        />

        <label className="label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          className="input"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={update('email')}
        />

        <label className="label" htmlFor="password">
          Mot de passe
        </label>
        <input
          id="password"
          className="input"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={form.password}
          onChange={update('password')}
        />
        <p className="card__hint">8 caractères minimum.</p>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="button button--primary" disabled={submitting}>
          {submitting ? 'Création…' : 'Créer mon compte'}
        </button>
      </form>

      <p className="card__hint">
        Déjà inscrit ? <Link to="/login">Se connecter</Link>
      </p>
    </section>
  )
}
