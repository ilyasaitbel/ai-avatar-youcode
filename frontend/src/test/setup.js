/**
 * Configuration globale des tests (Vitest + Testing Library).
 *
 * - Ajoute les matchers DOM (`toBeInTheDocument`, `toHaveTextContent`…).
 * - Nettoie automatiquement le DOM entre deux tests.
 */
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
})
