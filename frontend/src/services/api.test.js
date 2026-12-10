import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { ApiError, fetchHealth, sendMessage, setAuthToken } from './api'

/**
 * Tests du client HTTP : en-tête d'authentification et traduction des erreurs.
 * Ce sont les deux comportements qui cassent silencieusement une application.
 */

beforeEach(() => {
  setAuthToken(null)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('client API', () => {
  it('envoie le jeton JWT dans l’en-tête Authorization', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({}) })

    setAuthToken('jeton-de-test')
    await fetchHealth()

    const [, options] = globalThis.fetch.mock.calls[0]
    expect(options.headers.Authorization).toBe('Bearer jeton-de-test')
  })

  it('n’envoie pas d’en-tête Authorization sans jeton', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({}) })

    await fetchHealth()

    const [, options] = globalThis.fetch.mock.calls[0]
    expect(options.headers.Authorization).toBeUndefined()
  })

  it('sérialise le corps en JSON et pose le bon Content-Type', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({}) })

    await sendMessage({ message: 'Bonjour' })

    const [url, options] = globalThis.fetch.mock.calls[0]
    expect(url).toContain('/chat')
    expect(options.method).toBe('POST')
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(options.body)).toEqual({ message: 'Bonjour' })
  })

  it('remonte le message d’erreur renvoyé par FastAPI', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ detail: 'Email ou mot de passe incorrect.' }),
    })

    await expect(sendMessage({ message: 'x' })).rejects.toThrow('Email ou mot de passe incorrect.')
  })

  it('signale une API injoignable avec le code 0', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))

    const error = await fetchHealth().catch((caught) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(0)
    expect(error.message).toMatch(/impossible de joindre l'api/i)
  })
})
