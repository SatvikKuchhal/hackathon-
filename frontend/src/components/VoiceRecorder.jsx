import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Upload, Sparkles, Loader2, Radio, FileAudio } from 'lucide-react';

const ROLES = [
  { id: 'general', label: 'Auto-detect' },
  { id: 'fmcg', label: 'FMCG Rep' },
  { id: 'pharma', label: 'Pharma Rep' },
  { id: 'insurance', label: 'Insurance Surveyor' },
];

export default function VoiceRecorder({
  onAnalyze,
  onLoadSample,
  samples,
  loading,
  backendOnline,
}) {
  const [role, setRole] = useState('general');
  const [speechLang, setSpeechLang] = useState('hi-IN');
  const [transcript, setTranscript] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioFile, setAudioFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [micNote, setMicNote] = useState('');

  const mediaRecorderRef = useRef(null);
  const recognitionRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) setSpeechSupported(false);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const startRecording = async () => {
    setMicNote('');
    setAudioFile(null);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl('');
    }
    chunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], `visit_${Date.now()}.webm`, {
          type: 'audio/webm',
        });
        setAudioFile(file);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };

      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = setInterval(() => setRecordSeconds((s) => s + 1), 1000);

      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR) {
        const recognition = new SR();
        recognition.lang = speechLang;
        recognition.continuous = true;
        recognition.interimResults = true;
        let finalText = transcript ? transcript + ' ' : '';

        recognition.onresult = (event) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const chunk = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalText += chunk + ' ';
            } else {
              interim += chunk;
            }
          }
          setTranscript((finalText + interim).trim());
        };
        recognition.onerror = () => {
          setMicNote(
            'Live transcript paused — audio is still recording. You can edit text or upload to backend.'
          );
        };
        recognitionRef.current = recognition;
        try {
          recognition.start();
        } catch {
          // Ignore duplicate start errors in strict mode
        }
      } else {
        setMicNote(
          'Browser live speech-to-text is unavailable here (best in Chrome/Edge). Audio is still recorded.'
        );
      }
    } catch {
      setMicNote(
        'Microphone permission denied or no mic found. Paste a conversation or try a sample below.'
      );
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioFile(file);
    setAudioUrl(URL.createObjectURL(file));
    setMicNote(
      backendOnline
        ? `Ready to transcribe "${file.name}" via backend.`
        : `Attached "${file.name}". Note: start backend with GROQ_API_KEY/GEMINI_API_KEY to transcribe audio files, or paste transcript below.`
    );
  };

  const handleSubmit = () => {
    if (!transcript.trim() && !audioFile) return;
    onAnalyze({ transcript: transcript.trim(), audioFile, role });
  };

  const formatTime = (secs) => {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Record Field Visit</h2>
          <p className="text-sm text-slate-500">
            Speak in mixed Hindi + English (Hinglish), upload audio, or test a sample.
          </p>
        </div>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              Role: {r.label}
            </option>
          ))}
        </select>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        {!isRecording ? (
          <button
            onClick={startRecording}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition shadow-sm"
          >
            <Mic className="w-4 h-4" />
            Record Conversation
          </button>
        ) : (
          <button
            onClick={stopRecording}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium transition shadow-sm"
          >
            <Square className="w-4 h-4 fill-current" />
            Stop ({formatTime(recordSeconds)})
          </button>
        )}

        <button
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium transition"
        >
          <Upload className="w-4 h-4" />
          Upload Audio
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".webm,.wav,.mp3,.m4a,.ogg,audio/*"
          className="hidden"
          onChange={handleFileChange}
        />

        {speechSupported && (
          <select
            value={speechLang}
            onChange={(e) => setSpeechLang(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-2.5 py-2 bg-white text-slate-600"
            title="Live speech recognition language"
          >
            <option value="hi-IN">Live Mic: Hindi / Hinglish (hi-IN)</option>
            <option value="en-IN">Live Mic: Indian English (en-IN)</option>
          </select>
        )}

        {isRecording && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 animate-pulse">
            <Radio className="w-3.5 h-3.5" />
            Listening...
          </span>
        )}
      </div>

      {micNote && (
        <div className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-3 py-2">
          {micNote}
        </div>
      )}

      {audioUrl && (
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
          <FileAudio className="w-5 h-5 text-indigo-600 shrink-0" />
          <audio src={audioUrl} controls className="w-full h-8" />
        </div>
      )}

      {/* Transcript input */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-slate-600 uppercase tracking-wide">
            Conversation Transcript (Live or Typed)
          </label>
          {transcript && (
            <button
              onClick={() => setTranscript('')}
              className="text-xs text-slate-400 hover:text-slate-600"
            >
              Clear
            </button>
          )}
        </div>
        <textarea
          rows={4}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder='Example: "Aaj Sharma General Store se mila. Unhone bola payment next Friday tak aa jayega, aur 20 carton cooking oil order diya..."'
          className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition"
        />
      </div>

      {/* Action + Quick samples */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Demo samples:</span>
          {samples.map((s) => (
            <button
              key={s.id}
              onClick={() => {
                setTranscript(s.transcript);
                setRole(s.role);
                onLoadSample(s);
              }}
              className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 text-slate-700 transition"
            >
              {s.role.toUpperCase()}: {s.client_name?.split(' ')[0]}
            </button>
          ))}
        </div>

        <button
          onClick={handleSubmit}
          disabled={loading || (!transcript.trim() && !audioFile)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-sm font-medium transition shadow-sm"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Generate Report
            </>
          )}
        </button>
      </div>
    </div>
  );
}
