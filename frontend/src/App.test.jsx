import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

/**
 * Tests de l'application.
 *
 * `fetch` est remplacé par une fonction simulée : les tests ne dépendent pas
 * d'un serveur démarré, mais le code testé reste le vrai code (App, StatusCard,
 * services/api.js, formatage, gestion d'erreur).
 */

const HEALTH_PAYLOAD = {
  status: 'ok',
  app: 'AI Avatar API',
  version: '0.1.0',
  environment: 'development',
  python_version: '3.13.14',
  uptime_seconds: 134,
  timestamp: '2026-12-08T15:19:56.582906+00:00',
}

function mockFetchSuccess() {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => HEALTH_PAYLOAD,
  })
}

describe('App', () => {
  beforeEach(() => {
    mockFetchSuccess()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('affiche le titre du projet', async () => {
    render(<App />)
    expect(
      screen.getByRole('heading', { level: 1, name: /assistant qui parle/i }),
    ).toBeInTheDocument()

    // On attend la fin de l'effet de récupération de santé pour que React
    // termine ses mises à jour d'état dans un contexte de test propre.
    await screen.findByText('API connectée')
  })

  it('appelle réellement /health et affiche les données du backend', async () => {
    render(<App />)

    expect(await screen.findByText('API connectée')).toBeInTheDocument()

    // L'URL appelée doit correspondre au health check de l'API v1.
    expect(globalThis.fetch).toHaveBeenCalledTimes(1)
    expect(globalThis.fetch.mock.calls[0][0]).toContain('/api/v1/health')

    // Les valeurs affichées sont celles renvoyées par le serveur.
    expect(screen.getByText('AI Avatar API')).toBeInTheDocument()
    expect(screen.getByText('0.1.0')).toBeInTheDocument()
    expect(screen.getByText('3.13.14')).toBeInTheDocument()
    expect(screen.getByText('2 min 14 s')).toBeInTheDocument()
  })

  it('affiche une erreur claire si le backend est injoignable', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))

    render(<App />)

    expect(await screen.findByText('API injoignable')).toBeInTheDocument()
    expect(
      screen.getByText(/impossible de joindre l'api/i),
    ).toBeInTheDocument()
  })

  it('affiche une erreur si le serveur répond avec un code HTTP d’erreur', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({}),
    })

    render(<App />)

    expect(await screen.findByText('API injoignable')).toBeInTheDocument()
    expect(screen.getByText(/code 500/i)).toBeInTheDocument()
  })

  it('permet de relancer la vérification', async () => {
    const user = userEvent.setup()
    render(<App />)

    await screen.findByText('API connectée')

    await user.click(screen.getByRole('button', { name: /revérifier/i }))

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledTimes(2)
    })
  })

  it('affiche la feuille de route avec la phase 01 terminée', async () => {
    render(<App />)

    expect(screen.getByText('GitHub & initialisation')).toBeInTheDocument()
    expect(screen.getByText('Terminée')).toBeInTheDocument()
    expect(screen.getByText(/1 phase validée sur 17/)).toBeInTheDocument()

    await screen.findByText('API connectée')
  })
})
