import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

/**
 * Tests de l'application : routes publiques, routes protégées, contenu affiché.
 *
 * `fetch` est simulé : les tests ne dépendent pas d'un serveur démarré.
 */

const HEALTH_PAYLOAD = {
  status: 'ok',
  app: 'AI Avatar API',
  version: '0.2.0',
  environment: 'development',
  python_version: '3.13.14',
  uptime_seconds: 12,
  timestamp: '2026-12-10T17:00:00+00:00',
}

beforeEach(() => {
  localStorage.clear()
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => HEALTH_PAYLOAD,
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  window.history.pushState({}, '', '/')
})

describe('App', () => {
  it('affiche la page d’accueil publique', async () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { level: 1, name: /assistant qui parle/i }),
    ).toBeInTheDocument()

    // Laisse l'appel de santé se terminer proprement.
    await screen.findByText('API connectée')
  })

  it('propose la connexion et l’inscription aux visiteurs', async () => {
    render(<App />)

    expect(screen.getByRole('link', { name: /connexion/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /créer un compte/i })).toBeInTheDocument()

    await screen.findByText('API connectée')
  })

  it('redirige vers la connexion quand on ouvre une page protégée sans jeton', async () => {
    window.history.pushState({}, '', '/chat')

    render(<App />)

    expect(await screen.findByRole('heading', { name: /^connexion$/i })).toBeInTheDocument()
  })

  it('affiche la page d’inscription', async () => {
    window.history.pushState({}, '', '/register')

    render(<App />)

    expect(
      await screen.findByRole('heading', { name: /créer un compte/i }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/entreprise/i)).toBeInTheDocument()
  })
})
