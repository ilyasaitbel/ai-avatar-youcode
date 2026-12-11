import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as api from '../services/api'

/**
 * Moteur vocal de l'avatar.
 *
 * Trois sources audio alimentent le même `speechRef` :
 * 1. Les voix neuronales edge-tts (serveur) : le MP3 est lu via Web Audio et
 *    un `AnalyserNode` mesure le vrai signal → lip sync audio-réel.
 * 2. La synthèse vocale du navigateur, en repli si le service vocal est
 *    indisponible. Les événements `boundary` déclenchent alors la bouche.
 * 3. Le microphone de l'utilisateur : niveau RMS analysé en Web Audio.
 *
 * Pourquoi un ref et pas un state ? La bouche doit être mise à jour à 60 fps.
 * Passer par React provoquerait un rendu complet à chaque image.
 */

export const FALLBACK_VOWELS = ['aa', 'ee', 'ih', 'oh', 'ou']

const VOWEL_MAP = {
  a: 'aa', à: 'aa', â: 'aa', ä: 'aa',
  e: 'ee', é: 'ee', è: 'ee', ê: 'ee',
  i: 'ih', î: 'ih', ï: 'ih',
  o: 'oh', ô: 'oh',
  u: 'ou', ù: 'ou', û: 'ou',
}

/** Code BCP 47 attendu par speechSynthesis / SpeechRecognition. */
export function mapLanguageToBCP47(language) {
  if (!language) return 'fr-FR'
  const value = String(language).toLowerCase().replace('_', '-')
  if (value.startsWith('fr')) return 'fr-FR'
  if (value.startsWith('en')) return 'en-US'
  if (value.startsWith('ar')) return 'ar-SA'
  return value
}

/** Associe un caractère à la voyelle VRM la plus proche. */
export function vowelForChar(char) {
  return VOWEL_MAP[String(char || '').toLowerCase()] || null
}

/** Choisit la voyelle à afficher au début d'un mot. */
export function pickVowel(text, index = 0) {
  const characters = String(text || '')
  for (let offset = 0; offset < Math.min(32, characters.length); offset += 1) {
    const vowel = vowelForChar(characters[index + offset])
    if (vowel) return vowel
  }
  return FALLBACK_VOWELS[Math.abs(index) % FALLBACK_VOWELS.length]
}

/** Découpe un long texte en segments que speechSynthesis accepte partout. */
export function chunkTextForSpeech(text, maxLength = 180) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  if (!clean) return []

  const sentences = clean.match(/[^.!?。！？]+[.!?。！？]?/g) || [clean]
  const chunks = []
  let current = ''

  sentences.forEach((sentence) => {
    const part = sentence.trim()
    if (!part) return
    if (current && current.length + part.length + 1 <= maxLength) {
      current = `${current} ${part}`
      return
    }
    if (current) chunks.push(current)
    current = part.length > maxLength ? part.slice(0, maxLength) : part
  })
  if (current) chunks.push(current)
  return chunks
}

/** Voyelle approchée à partir de l'énergie par bandes du signal. */
export function vowelFromSpectrum(low, mid, high) {
  if (low > mid * 1.15 && low > high * 1.15) return 'oh'
  if (high > mid * 1.1) return 'ee'
  if (mid > high * 1.25) return 'aa'
  return 'ih'
}

export function useSpeechAvatar({
  speechRef,
  onTranscript,
  language = 'fr',
  voiceId = '',
} = {}) {
  const fallbackRef = useRef({ level: 0, vowel: 'aa', source: null })
  const levelRef = speechRef || fallbackRef

  const [speaking, setSpeaking] = useState(false)
  const [listening, setListening] = useState(false)
  const [voiceEnabled, setVoiceEnabled] = useState(true)
  const [status, setStatus] = useState('')

  const ttsAvailable =
    typeof window !== 'undefined' && 'speechSynthesis' in window
  const SpeechRecognitionClass =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null
  const recognitionAvailable = Boolean(SpeechRecognitionClass)

  const languageRef = useRef(language)
  const voiceEnabledRef = useRef(voiceEnabled)
  const queueRef = useRef([])
  const rafRef = useRef(0)
  const activeRef = useRef(0)
  const boundaryRef = useRef({ at: 0, duration: 220, vowel: 'aa' })
  const audioRef = useRef(null)
  const micRef = useRef(null)
  const recognitionRef = useRef(null)
  const onTranscriptRef = useRef(onTranscript)

  useEffect(() => { languageRef.current = language }, [language])
  useEffect(() => { voiceEnabledRef.current = voiceEnabled }, [voiceEnabled])
  useEffect(() => { onTranscriptRef.current = onTranscript }, [onTranscript])

  /** Remet la bouche au repos et libère l'audio en cours. */
  const finish = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
    }
    const audio = audioRef.current
    if (audio) {
      cancelAnimationFrame(audio.raf)
      try { audio.source.stop() } catch (error) { /* déjà terminé */ }
      audio.context.close?.()
      audioRef.current = null
    }
    if (levelRef.current.source === 'tts' || levelRef.current.source === 'edge') {
      levelRef.current.level = 0
      levelRef.current.source = null
    }
    setSpeaking(false)
  }, [levelRef])

  // --- Repli : synthèse intégrée au navigateur --------------------------
  const animateMouth = useCallback(function animateMouth() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const elapsed = now - boundaryRef.current.at
    if (elapsed >= 0 && elapsed < boundaryRef.current.duration) {
      levelRef.current.level =
        Math.sin((elapsed / boundaryRef.current.duration) * Math.PI) * 0.95
    } else {
      levelRef.current.level = 0.06 + Math.abs(Math.sin(now / 140)) * 0.12
    }
    levelRef.current.vowel = boundaryRef.current.vowel
    rafRef.current = requestAnimationFrame(animateMouth)
  }, [levelRef])

  const speakNext = useCallback(function speakNext() {
    if (!queueRef.current.length) {
      finish()
      return
    }

    const chunk = queueRef.current.shift()
    const utterance = new SpeechSynthesisUtterance(chunk)
    const code = mapLanguageToBCP47(languageRef.current)
    utterance.lang = code
    utterance.rate = 0.98
    utterance.pitch = 1.04

    const voices = window.speechSynthesis.getVoices() || []
    const voice =
      voices.find((item) => item.lang.toLowerCase().replace('_', '-') === code.toLowerCase()) ||
      voices.find((item) => item.lang.toLowerCase().startsWith(code.slice(0, 2)))
    if (voice) utterance.voice = voice

    utterance.onboundary = (event) => {
      boundaryRef.current = {
        at: typeof performance !== 'undefined' ? performance.now() : Date.now(),
        duration: 150 + Math.random() * 130,
        vowel: pickVowel(chunk, event.charIndex || 0),
      }
      if (!rafRef.current) rafRef.current = requestAnimationFrame(animateMouth)
    }
    utterance.onend = () => speakNext()
    utterance.onerror = () => finish()

    window.speechSynthesis.speak(utterance)
  }, [animateMouth, finish])

  // --- Voix neuronale : MP3 analysé par Web Audio -----------------------
  const speakWithEdge = useCallback(async (text, spokenLanguage, id) => {
    const token = ++activeRef.current
    try {
      const buffer = await api.synthesizeSpeech({
        text,
        voice: id,
        language: spokenLanguage || languageRef.current,
      })
      if (token !== activeRef.current) return false

      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      const context = new AudioContextClass()
      await context.resume()
      const decoded = await context.decodeAudioData(buffer.slice(0))
      if (token !== activeRef.current) {
        context.close?.()
        return false
      }

      const analyser = context.createAnalyser()
      analyser.fftSize = 512
      analyser.smoothingTimeConstant = 0.72
      const source = context.createBufferSource()
      source.buffer = decoded
      source.connect(analyser)
      analyser.connect(context.destination)

      const audio = {
        context,
        source,
        analyser,
        timeData: new Uint8Array(analyser.fftSize),
        freqData: new Uint8Array(analyser.frequencyBinCount),
        raf: 0,
      }
      audioRef.current = audio

      const hzPerBin = context.sampleRate / analyser.fftSize
      const bandLevel = (fromHz, toHz) => {
        const from = Math.max(0, Math.floor(fromHz / hzPerBin))
        const to = Math.min(audio.freqData.length - 1, Math.ceil(toHz / hzPerBin))
        let sum = 0
        for (let index = from; index <= to; index += 1) sum += audio.freqData[index]
        return sum / Math.max(1, to - from + 1)
      }

      const tick = () => {
        if (audioRef.current !== audio) return
        analyser.getByteTimeDomainData(audio.timeData)
        let sum = 0
        for (let index = 0; index < audio.timeData.length; index += 1) {
          const sample = (audio.timeData[index] - 128) / 128
          sum += sample * sample
        }
        const rms = Math.sqrt(sum / audio.timeData.length)

        analyser.getByteFrequencyData(audio.freqData)
        const low = bandLevel(0, 600)
        const mid = bandLevel(600, 1800)
        const high = bandLevel(1800, 4000)

        levelRef.current.source = 'edge'
        levelRef.current.level = Math.min(1, rms * 8)
        levelRef.current.vowel = vowelFromSpectrum(low, mid, high)
        audio.raf = requestAnimationFrame(tick)
      }

      source.onended = () => {
        if (token === activeRef.current) finish()
      }
      source.start()
      levelRef.current.source = 'edge'
      levelRef.current.level = 0
      setSpeaking(true)
      tick()
      return true
    } catch (error) {
      // Le service vocal peut être hors ligne : on n'échoue pas la réponse.
      return false
    }
  }, [finish, levelRef])

  const speak = useCallback(async (text, spokenLanguage) => {
    if (!voiceEnabledRef.current) return false
    const clean = String(text || '').replace(/\s+/g, ' ').trim()
    if (!clean) return false

    // On annule tout audio précédent avant d'en lancer un nouveau.
    activeRef.current += 1
    finish()

    if (voiceId) {
      const done = await speakWithEdge(clean, spokenLanguage || languageRef.current, voiceId)
      if (done) return true
      setStatus('Voix neuronale indisponible : voix du navigateur utilisée.')
    }
    if (!ttsAvailable) return false

    window.speechSynthesis.cancel()
    queueRef.current = chunkTextForSpeech(clean)
    levelRef.current.source = 'tts'
    levelRef.current.level = 0
    boundaryRef.current.at = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (!rafRef.current) rafRef.current = requestAnimationFrame(animateMouth)
    setSpeaking(true)
    speakNext()
    return true
  }, [animateMouth, finish, levelRef, speakNext, speakWithEdge, ttsAvailable, voiceId])

  const stopSpeaking = useCallback(() => {
    activeRef.current += 1
    queueRef.current = []
    if (ttsAvailable) window.speechSynthesis.cancel()
    finish()
  }, [finish, ttsAvailable])

  // --- Microphone : real RMS level from the audio signal -----------------
  const stopMicAnalysis = useCallback(() => {
    const mic = micRef.current
    if (!mic) return
    cancelAnimationFrame(mic.raf)
    mic.stream.getTracks().forEach((track) => track.stop())
    mic.context.close?.()
    micRef.current = null
    if (levelRef.current.source === 'mic') {
      levelRef.current.level = 0
      levelRef.current.source = null
    }
  }, [levelRef])

  const startMicAnalysis = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return false
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      const context = new AudioContextClass()
      const source = context.createMediaStreamSource(stream)
      const analyser = context.createAnalyser()
      analyser.fftSize = 512
      analyser.smoothingTimeConstant = 0.75
      source.connect(analyser)

      const mic = {
        stream, context, source, analyser,
        data: new Uint8Array(analyser.fftSize),
        raf: 0,
      }
      micRef.current = mic

      const tick = () => {
        analyser.getByteTimeDomainData(mic.data)
        let sum = 0
        for (let index = 0; index < mic.data.length; index += 1) {
          const sample = (mic.data[index] - 128) / 128
          sum += sample * sample
        }
        const rms = Math.sqrt(sum / mic.data.length)
        levelRef.current.source = 'mic'
        levelRef.current.level = Math.min(1, rms * 8)
        levelRef.current.vowel = rms > 0.14 ? 'aa' : 'ee'
        mic.raf = requestAnimationFrame(tick)
      }
      tick()
      return true
    } catch (error) {
      setStatus('Micro inaccessible : autorisez son usage dans le navigateur.')
      return false
    }
  }, [levelRef])

  const stopListening = useCallback(() => {
    const recognition = recognitionRef.current
    recognitionRef.current = null
    if (recognition) {
      try { recognition.stop() } catch (error) { /* déjà arrêté */ }
    }
    stopMicAnalysis()
    setListening(false)
  }, [stopMicAnalysis])

  const startListening = useCallback(async () => {
    if (!recognitionAvailable) {
      setStatus('Reconnaissance vocale indisponible : utilisez Chrome ou Edge.')
      return false
    }

    stopSpeaking()
    const recognition = new SpeechRecognitionClass()
    recognition.lang = mapLanguageToBCP47(languageRef.current)
    recognition.continuous = false
    recognition.interimResults = true
    recognition.maxAlternatives = 1

    recognition.onresult = (event) => {
      let transcript = ''
      for (let index = 0; index < event.results.length; index += 1) {
        transcript += event.results[index][0].transcript
      }
      onTranscriptRef.current?.(transcript.trim())
    }
    recognition.onerror = (event) => {
      const messages = {
        'not-allowed': 'Accès au micro refusé. Autorisez-le dans le navigateur.',
        'no-speech': 'Aucune voix détectée. Réessayez.',
        network: 'La reconnaissance vocale nécessite une connexion réseau.',
      }
      setStatus(messages[event.error] || `Erreur vocale : ${event.error}`)
    }
    recognition.onend = () => {
      recognitionRef.current = null
      stopMicAnalysis()
      setListening(false)
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
      setListening(true)
      setStatus('Je vous écoute…')
      await startMicAnalysis()
      return true
    } catch (error) {
      recognitionRef.current = null
      setStatus('Impossible de démarrer le micro.')
      return false
    }
  }, [recognitionAvailable, SpeechRecognitionClass, startMicAnalysis, stopMicAnalysis, stopSpeaking])

  useEffect(() => () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    const audio = audioRef.current
    if (audio) {
      try { audio.source.stop() } catch (error) { /* ignoré */ }
      audio.context.close?.()
    }
    const mic = micRef.current
    if (mic) {
      mic.stream.getTracks().forEach((track) => track.stop())
      mic.context.close?.()
    }
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    levelRef.current.level = 0
    levelRef.current.source = null
  }, [levelRef])

  useEffect(() => {
    if (!status) return undefined
    const timer = setTimeout(() => setStatus(''), 6000)
    return () => clearTimeout(timer)
  }, [status])

  const capabilities = useMemo(
    () => ({
      tts: ttsAvailable,
      recognition: recognitionAvailable,
      microphone:
        typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
      edge: Boolean(voiceId),
    }),
    [recognitionAvailable, ttsAvailable, voiceId],
  )

  return {
    speak,
    stopSpeaking,
    startListening,
    stopListening,
    speaking,
    listening,
    voiceEnabled,
    setVoiceEnabled,
    status,
    capabilities,
  }
}

export default useSpeechAvatar
