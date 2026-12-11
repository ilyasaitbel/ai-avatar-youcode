import { describe, expect, it } from 'vitest'
import {
  chunkTextForSpeech,
  mapLanguageToBCP47,
  pickVowel,
  vowelForChar,
  vowelFromSpectrum,
} from './useSpeechAvatar'

describe('mapLanguageToBCP47', () => {
  it('convertit les langues de l’application en codes navigateur', () => {
    expect(mapLanguageToBCP47('fr')).toBe('fr-FR')
    expect(mapLanguageToBCP47('en')).toBe('en-US')
    expect(mapLanguageToBCP47('ar')).toBe('ar-SA')
  })

  it('gère une langue déjà codée et une valeur vide', () => {
    expect(mapLanguageToBCP47('fr_FR')).toBe('fr-FR')
    expect(mapLanguageToBCP47('')).toBe('fr-FR')
  })
})

describe('vowelForChar / pickVowel', () => {
  it('reconnaît les voyelles accentuées du français', () => {
    expect(vowelForChar('é')).toBe('ee')
    expect(vowelForChar('À')).toBe('aa')
    expect(vowelForChar('û')).toBe('ou')
    expect(vowelForChar('b')).toBeNull()
  })

  it('choisit une voyelle VRM valide pour un mot', () => {
    expect(['aa', 'ee', 'ih', 'oh', 'ou']).toContain(pickVowel('bonjour', 0))
    expect(pickVowel('été', 0)).toBe('ee')
    expect(pickVowel('', 0)).toBe('aa')
  })
})

describe('chunkTextForSpeech', () => {
  it('découpe un texte long sans dépasser la limite', () => {
    const text = `${'Première phrase. '.repeat(8)}${'Deuxième phrase. '.repeat(8)}`
    const chunks = chunkTextForSpeech(text, 80)
    expect(chunks.length).toBeGreaterThan(1)
    chunks.forEach((chunk) => expect(chunk.length).toBeLessThanOrEqual(80))
  })

  it('ignore un texte vide et normalise les espaces', () => {
    expect(chunkTextForSpeech('   ')).toEqual([])
    expect(chunkTextForSpeech('  Bonjour   tout  le  monde ')).toEqual([
      'Bonjour tout le monde',
    ])
  })
})

describe('vowelFromSpectrum', () => {
  it('choisit une voyelle VRM selon les bandes de fréquence', () => {
    expect(vowelFromSpectrum(90, 30, 10)).toBe('oh')
    expect(vowelFromSpectrum(10, 30, 90)).toBe('ee')
    expect(vowelFromSpectrum(10, 90, 20)).toBe('aa')
    expect(['aa', 'ee', 'ih', 'oh', 'ou']).toContain(vowelFromSpectrum(20, 20, 20))
  })
})
