import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../context/AuthContext'
import LoginPage from './LoginPage'

/** Rend la page de connexion avec le routeur et le contexte d'authentification. */

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/chat" element={<p>Page de chat</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('LoginPage', () => {
  it('affiche les champs email et mot de passe', () => {
    renderLogin()

    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/mot de passe/i)).toBeInTheDocument()
  })

  it('affiche l’erreur renvoyée par l’API en cas d’identifiants incorrects', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ detail: 'Email ou mot de passe incorrect.' }),
    })

    const user = userEvent.setup()
    renderLogin()

    await user.type(screen.getByLabelText(/email/i), 'admin@atlas.ma')
    await user.type(screen.getByLabelText(/mot de passe/i), 'mauvais')
    await user.click(screen.getByRole('button', { name: /se connecter/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/mot de passe incorrect/i)
  })

  it('enregistre le jeton et redirige après une connexion réussie', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        access_token: 'jeton-abc',
        token_type: 'bearer',
        user: { id: 1, email: 'admin@atlas.ma', full_name: 'Admin', role: 'admin', company_id: 1 },
      }),
    })

    const user = userEvent.setup()
    renderLogin()

    await user.type(screen.getByLabelText(/email/i), 'admin@atlas.ma')
    await user.type(screen.getByLabelText(/mot de passe/i), 'motdepasse123')
    await user.click(screen.getByRole('button', { name: /se connecter/i }))

    expect(await screen.findByText('Page de chat')).toBeInTheDocument()
    expect(localStorage.getItem('ai-avatar-token')).toBe('jeton-abc')
  })
})
