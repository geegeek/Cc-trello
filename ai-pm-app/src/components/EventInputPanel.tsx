'use client'

import { useState, useRef, useCallback } from 'react'
import { useMutation } from '@tanstack/react-query'

interface EventInputPanelProps {
  projectId: string
  onAnalysisComplete: () => void
}

type InputMode = 'text' | 'voice'

export function EventInputPanel({ projectId, onAnalysisComplete }: EventInputPanelProps) {
  const [mode, setMode] = useState<InputMode>('text')
  const [textInput, setTextInput] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [result, setResult] = useState<{ summary: string; suggestions: { id: string }[] } | null>(null)

  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const chunksRef = useRef<string[]>([])

  const analyze = useMutation({
    mutationFn: ({ content, sourceType }: { content: string; sourceType: string }) =>
      fetch(`/api/projects/${projectId}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, sourceType }),
      }).then((r) => r.json()),
    onSuccess: (data) => {
      setResult(data)
      setTextInput('')
      setTranscript('')
      onAnalysisComplete()
    },
  })

  const startRecording = useCallback(() => {
    if (typeof window === 'undefined') return

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition as (new () => SpeechRecognition) | undefined

    if (!SR) {
      alert('Il riconoscimento vocale non è supportato in questo browser. Prova Chrome.')
      return
    }

    const recognition: SpeechRecognition = new SR()
    recognition.lang = 'it-IT'
    recognition.continuous = true
    recognition.interimResults = true

    chunksRef.current = []

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = ''
      let final = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          final += event.results[i][0].transcript + ' '
        } else {
          interim += event.results[i][0].transcript
        }
      }
      if (final) chunksRef.current.push(final)
      setTranscript(chunksRef.current.join('') + interim)
    }

    recognition.onerror = () => {
      setIsRecording(false)
    }

    recognition.onend = () => {
      setIsRecording(false)
      setTranscript(chunksRef.current.join(''))
    }

    recognitionRef.current = recognition
    recognition.start()
    setIsRecording(true)
    setTranscript('')
  }, [])

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      recognitionRef.current = null
    }
    setIsRecording(false)
  }, [])

  const handleSubmitText = () => {
    if (!textInput.trim()) return
    analyze.mutate({ content: textInput.trim(), sourceType: 'TEXT' })
  }

  const handleSubmitVoice = () => {
    if (!transcript.trim()) return
    analyze.mutate({ content: transcript.trim(), sourceType: 'VOICE' })
  }

  return (
    <div className="flex flex-col h-full">
      {/* Panel header */}
      <div className="px-4 py-3 border-b border-gray-100">
        <h3 className="text-sm font-semibold text-gray-800">🤖 Aggiornamento AI</h3>
        <p className="text-xs text-gray-400 mt-0.5">Inserisci un aggiornamento per ricevere suggerimenti</p>
      </div>

      {/* Mode selector */}
      <div className="flex gap-1 px-4 py-3 border-b border-gray-100">
        <button
          onClick={() => setMode('text')}
          className={`flex-1 text-xs py-2 rounded-lg font-medium transition-colors ${
            mode === 'text' ? 'bg-indigo-100 text-indigo-700' : 'text-gray-500 hover:bg-gray-100'
          }`}
        >
          ✏️ Testo
        </button>
        <button
          onClick={() => setMode('voice')}
          className={`flex-1 text-xs py-2 rounded-lg font-medium transition-colors ${
            mode === 'voice' ? 'bg-indigo-100 text-indigo-700' : 'text-gray-500 hover:bg-gray-100'
          }`}
        >
          🎤 Voce
        </button>
      </div>

      {/* Input area */}
      <div className="flex-1 p-4 flex flex-col gap-3">
        {mode === 'text' ? (
          <>
            <textarea
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Descrivi cosa è successo, cosa hai fatto, cosa è in attesa...&#10;&#10;Es: 'Ho chiamato il cliente ABC. Mi ha confermato che la VPN è funzionante ma vuole ancora un report sul firewall entro venerdì. Abbiamo anche discusso dell'espansione del contratto.'"
              rows={8}
              className="w-full text-sm px-3 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
            <button
              onClick={handleSubmitText}
              disabled={!textInput.trim() || analyze.isPending}
              className="w-full bg-indigo-600 text-white text-sm font-medium py-2.5 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {analyze.isPending ? '🔄 Analisi in corso...' : '🧠 Analizza con AI'}
            </button>
          </>
        ) : (
          <div className="space-y-3">
            {/* Voice recorder */}
            <div className="text-center">
              <button
                onClick={isRecording ? stopRecording : startRecording}
                className={`w-16 h-16 rounded-full text-2xl transition-all shadow-lg ${
                  isRecording
                    ? 'bg-red-500 text-white animate-pulse scale-110 shadow-red-200'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700'
                }`}
              >
                {isRecording ? '⏹' : '🎤'}
              </button>
              <p className="text-xs text-gray-500 mt-2">
                {isRecording ? 'Registrazione in corso... Clicca per fermare' : 'Clicca per iniziare a registrare'}
              </p>
            </div>

            {/* Live transcript */}
            {(transcript || isRecording) && (
              <div>
                <p className="text-xs font-medium text-gray-600 mb-1">
                  Trascrizione {isRecording ? '(in corso...)' : '(completata)'}:
                </p>
                <div className={`bg-gray-50 rounded-lg p-3 text-sm text-gray-700 min-h-16 border ${isRecording ? 'border-red-200' : 'border-gray-200'}`}>
                  {transcript || <span className="text-gray-400 italic">In ascolto...</span>}
                </div>
              </div>
            )}

            {/* Editable transcript after recording */}
            {!isRecording && transcript && (
              <div className="space-y-2">
                <p className="text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2 border border-amber-100">
                  ⚠️ Verifica la trascrizione prima di inviarla all&apos;AI
                </p>
                <textarea
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  rows={4}
                  className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
                <button
                  onClick={handleSubmitVoice}
                  disabled={!transcript.trim() || analyze.isPending}
                  className="w-full bg-indigo-600 text-white text-sm font-medium py-2.5 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                >
                  {analyze.isPending ? '🔄 Analisi in corso...' : '🧠 Conferma e analizza'}
                </button>
                <button
                  onClick={() => { setTranscript(''); chunksRef.current = [] }}
                  className="w-full text-sm text-gray-400 hover:text-gray-600 py-1"
                >
                  Cancella trascrizione
                </button>
              </div>
            )}
          </div>
        )}

        {/* Result */}
        {result && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-3">
            <p className="text-xs font-semibold text-green-700 mb-1">✅ Analisi completata</p>
            <p className="text-sm text-green-800">{result.summary}</p>
            <p className="text-xs text-green-600 mt-2">
              {result.suggestions.length} suggeriment{result.suggestions.length === 1 ? 'o' : 'i'} generati →{' '}
              <span className="font-medium">vai alla tab &quot;Suggerimenti AI&quot;</span>
            </p>
          </div>
        )}

        {/* Error */}
        {analyze.isError && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3">
            <p className="text-xs text-red-700">Errore durante l&apos;analisi. Riprova.</p>
          </div>
        )}
      </div>

      {/* Tips */}
      <div className="px-4 py-3 border-t border-gray-100 bg-gray-50/50">
        <p className="text-xs text-gray-400 font-medium mb-1">💡 Suggerimenti</p>
        <ul className="text-xs text-gray-400 space-y-0.5">
          <li>• Descrivi cosa è successo nel dettaglio</li>
          <li>• Menziona nomi, date, blocchi</li>
          <li>• L&apos;AI propone, tu approvi</li>
        </ul>
      </div>
    </div>
  )
}
