import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Pause,
  Play,
  Square,
  Upload,
  FileAudio,
  X,
  ArrowRight,
  Check,
  Loader2,
  AlertCircle,
  MessageSquareText,
  MapPin,
} from 'lucide-react';
import { ROLE_OPTIONS, formatTimer } from '../lib/format.js';

const MAX_SECONDS = 8 * 60; // 8 minutes
const BAR_COUNT = 28;

const PROGRESS_STAGES = [
  { id: 'upload', label: 'Uploading audio' },
  { id: 'transcribe', label: 'Writing down the conversation' },
  { id: 'extract', label: 'Finding promises, orders & risks' },
  { id: 'save', label: 'Saving to client history' },
];

export default function RecorderPanel({ onAnalyze, loading, error }) {
  const [role, setRole] = useState('fmcg');
  const [transcript, setTranscript] = useState('');
  const [showTextFallback, setShowTextFallback] = useState(false);
  const [speechLang, setSpeechLang] = useState('hi-IN');
  const [speechSupported, setSpeechSupported] = useState(false);

  const [recordState, setRecordState] = useState('idle'); // idle | recording | paused
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState(() => Array(BAR_COUNT).fill(12));
  const [audioFile, setAudioFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [micNote, setMicNote] = useState('');

  const [stageIndex, setStageIndex] = useState(0);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const recognitionRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const rafRef = useRef(null);
  const fileInputRef = useRef(null);
  const finalTranscriptRef = useRef('');

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    setSpeechSupported(Boolean(SR));
  }, []);

  useEffect(() => {
    if (!loading) {
      setStageIndex(0);
      return;
    }
    const timers = [
      setTimeout(() => setStageIndex(1), 900),
      setTimeout(() => setStageIndex(2), 2800),
      setTimeout(() => setStageIndex(3), 5200),
    ];
    return () => timers.forEach(clearTimeout);
  }, [loading]);

  useEffect(() => {
    return () => {
      cleanupAudioResources();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cleanupAudioResources = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const startMeter = (stream) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(data);
        const next = [];
        for (let i = 0; i < BAR_COUNT; i += 1) {
          const idx = Math.floor((i / BAR_COUNT) * data.length);
          const val = data[idx] || 0;
          next.push(Math.max(10, Math.min(100, Math.round((val / 255) * 100))));
        }
        setLevels(next);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Waveform is optional visual feedback
    }
  };

  const startRecognition = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    try {
      const recognition = new SR();
      recognition.lang = speechLang;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const text = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscriptRef.current += `${text} `;
          } else {
            interim += text;
          }
        }
        setTranscript((finalTranscriptRef.current + interim).trim());
      };
      recognition.onerror = () => {
        // Keep recording audio cleanly
      };
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      // ignore duplicate start
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupAudioResources();
    }
    setRecordState('idle');
    setLevels(Array(BAR_COUNT).fill(12));
  };

  const startRecording = async () => {
    setMicNote('');
    clearAudio();
    chunksRef.current = [];
    finalTranscriptRef.current = transcript ? `${transcript} ` : '';

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blobType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: blobType });
        const ext = blobType.includes('mp4') ? 'm4a' : blobType.includes('ogg') ? 'ogg' : 'webm';
        const file = new File([blob], `field-visit-${Date.now()}.${ext}`, { type: blobType });
        setAudioFile(file);
        setAudioUrl(URL.createObjectURL(blob));
        cleanupAudioResources();
      };

      recorder.start(250);
      setRecordState('recording');
      setElapsed(0);
      startMeter(stream);
      if (showTextFallback && speechSupported) startRecognition();

      timerRef.current = setInterval(() => {
        setElapsed((prev) => {
          if (prev + 1 >= MAX_SECONDS) {
            stopRecording();
            setMicNote('Reached the 8-minute recording limit. Your audio is ready to submit.');
            return MAX_SECONDS;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setMicNote(
        'Microphone access was blocked or unavailable. You can upload an audio file or type the visit notes instead.'
      );
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.pause();
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      setRecordState('paused');
      setLevels(Array(BAR_COUNT).fill(14));
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current?.state === 'paused') {
      mediaRecorderRef.current.resume();
      if (streamRef.current) startMeter(streamRef.current);
      if (showTextFallback && speechSupported) startRecognition();
      timerRef.current = setInterval(() => {
        setElapsed((prev) => {
          if (prev + 1 >= MAX_SECONDS) {
            stopRecording();
            return MAX_SECONDS;
          }
          return prev + 1;
        });
      }, 1000);
      setRecordState('recording');
    }
  };

  const clearAudio = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl('');
    setAudioFile(null);
    setElapsed(0);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    clearAudio();
    setMicNote('');
    setAudioFile(file);
    setAudioUrl(URL.createObjectURL(file));
    e.target.value = '';
  };

  const handleSubmit = async () => {
    if (!audioFile && !transcript.trim()) return;
    const ok = await onAnalyze({
      audioFile: audioFile || null,
      transcript: audioFile ? '' : transcript.trim(),
      roleHint: role,
    });
    if (ok) {
      clearAudio();
      setTranscript('');
      finalTranscriptRef.current = '';
    }
  };

  const canSubmit = !loading && recordState === 'idle' && (Boolean(audioFile) || Boolean(transcript.trim()));

  return (
    <div className="bg-white rounded-2xl border border-ink-200 shadow-card overflow-hidden">
      {/* Header */}
      <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-ink-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-ink-900">
            Log a new visit
          </h2>
          <p className="text-xs sm:text-sm text-ink-500 mt-0.5">
            Record or upload a 15-second to 8-minute Hindi + English conversation.
          </p>
        </div>

        {/* Industry selector */}
        <div className="flex flex-wrap gap-1.5">
          {ROLE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRole(opt.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition border ${
                role === opt.id
                  ? 'bg-ink-900 text-white border-ink-900'
                  : 'bg-white text-ink-600 border-ink-200 hover:border-ink-300 hover:text-ink-900'
              }`}
              title={opt.hint}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        {/* Helpful speaking instruction */}
        <div className="flex items-start gap-3 rounded-xl border border-brand-200/80 bg-brand-50/55 px-4 py-3">
          <div className="w-7 h-7 rounded-lg bg-brand-100 text-brand-800 flex items-center justify-center shrink-0 mt-0.5">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="text-xs leading-relaxed text-ink-700">
            <p className="font-semibold text-brand-900">
              Before you speak: say the full store name and location
            </p>
            <p className="mt-0.5 text-ink-600">
              For example: <span className="font-medium text-ink-800">“Sharma General Store, Sector 18 market”</span> or{' '}
              <span className="font-medium text-ink-800">“Dr. Mehta Clinic, MG Road”</span>. This helps save every visit under the right client so you and your manager don&apos;t mix up two shops with the same name.
            </p>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {micNote && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            {micNote}
          </div>
        )}

        {/* Loading Multi-stage Progress */}
        {loading ? (
          <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-brand-600 text-white flex items-center justify-center">
                <Loader2 className="w-4 h-4 animate-spin" />
              </div>
              <div>
                <p className="text-sm font-semibold text-ink-900">
                  Creating your visit report...
                </p>
                <p className="text-xs text-ink-600">
                  Longer recordings can take a little extra time. Keep this tab open.
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
              {PROGRESS_STAGES.map((stage, idx) => {
                const done = idx < stageIndex;
                const active = idx === stageIndex;
                return (
                  <div
                    key={stage.id}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 border text-xs transition ${
                      done
                        ? 'bg-white border-emerald-200 text-emerald-800 font-medium'
                        : active
                          ? 'bg-white border-brand-500 text-ink-900 font-semibold shadow-subtle'
                          : 'bg-white/50 border-ink-200/70 text-ink-400'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                        done
                          ? 'bg-emerald-100 text-emerald-700'
                          : active
                            ? 'bg-brand-600 text-white'
                            : 'bg-ink-100 text-ink-400'
                      }`}
                    >
                      {done ? <Check className="w-3 h-3" /> : idx + 1}
                    </span>
                    <span className="truncate">{stage.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            {/* Recorder Surface */}
            <div
              className={`rounded-2xl border p-5 transition ${
                recordState === 'recording'
                  ? 'border-rose-200 bg-rose-50/40'
                  : recordState === 'paused'
                    ? 'border-amber-200 bg-amber-50/30'
                    : 'border-ink-200 bg-ink-50/60'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  {recordState === 'idle' ? (
                    <button
                      type="button"
                      onClick={startRecording}
                      className="w-12 h-12 rounded-full bg-ink-900 hover:bg-ink-800 text-white flex items-center justify-center shadow-subtle transition shrink-0"
                      aria-label="Start recording"
                    >
                      <Mic className="w-5 h-5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="w-12 h-12 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-subtle transition shrink-0"
                      aria-label="Stop recording"
                    >
                      <Square className="w-4 h-4 fill-current" />
                    </button>
                  )}

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-ink-900">
                        {recordState === 'recording'
                          ? 'Recording conversation...'
                          : recordState === 'paused'
                            ? 'Recording paused'
                            : audioFile
                              ? 'Audio ready to turn into a report'
                              : 'Tap to start recording'}
                      </span>
                      {recordState === 'recording' && (
                        <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                      )}
                    </div>
                    <p className="text-xs text-ink-500 mt-0.5 tabular-nums">
                      {recordState !== 'idle'
                        ? `${formatTimer(elapsed)} / 08:00`
                        : audioFile
                          ? `${audioFile.name} · ${(audioFile.size / (1024 * 1024)).toFixed(1)} MB`
                          : 'Works smoothly on mobile & laptop microphones'}
                    </p>
                  </div>
                </div>

                {/* Secondary actions */}
                <div className="flex items-center gap-2">
                  {recordState === 'recording' && (
                    <button
                      type="button"
                      onClick={pauseRecording}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-ink-200 hover:bg-ink-50 text-xs font-medium text-ink-800 transition"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </button>
                  )}
                  {recordState === 'paused' && (
                    <button
                      type="button"
                      onClick={resumeRecording}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-ink-200 hover:bg-ink-50 text-xs font-medium text-ink-800 transition"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Resume
                    </button>
                  )}
                  {recordState === 'idle' && (
                    <>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-ink-200 hover:bg-ink-100 text-xs font-medium text-ink-700 transition"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Upload audio
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".webm,.wav,.mp3,.m4a,.ogg,audio/*"
                        className="hidden"
                        onChange={handleFileChange}
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Waveform */}
              {recordState !== 'idle' && (
                <div className="mt-4 flex items-end gap-1 h-10 px-1" aria-hidden="true">
                  {levels.map((val, i) => (
                    <span
                      key={i}
                      className={`flex-1 rounded-full transition-all duration-100 ${
                        recordState === 'recording' ? 'bg-rose-500/80' : 'bg-amber-400/70'
                      }`}
                      style={{ height: `${Math.max(12, val)}%` }}
                    />
                  ))}
                </div>
              )}

              {/* Playback preview */}
              {audioUrl && recordState === 'idle' && (
                <div className="mt-4 flex items-center gap-3 rounded-xl bg-white border border-ink-200 px-3 py-2">
                  <FileAudio className="w-4 h-4 text-brand-700 shrink-0" />
                  <audio src={audioUrl} controls className="w-full h-8" />
                  <button
                    type="button"
                    onClick={clearAudio}
                    className="p-1.5 rounded-lg text-ink-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                    title="Remove audio"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Optional typed/live text toggle */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowTextFallback((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-600 hover:text-ink-900 transition"
                >
                  <MessageSquareText className="w-3.5 h-3.5 text-ink-400" />
                  {showTextFallback ? 'Hide typed note option' : 'Prefer to type or paste notes instead?'}
                </button>

                {showTextFallback && speechSupported && (
                  <select
                    value={speechLang}
                    onChange={(e) => setSpeechLang(e.target.value)}
                    className="text-[11px] border border-ink-200 rounded-lg px-2 py-1 bg-white text-ink-600"
                  >
                    <option value="hi-IN">Live text: Hindi / Hinglish</option>
                    <option value="en-IN">Live text: Indian English</option>
                  </select>
                )}
              </div>

              {showTextFallback && (
                <textarea
                  rows={4}
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder='Example: "Aaj Sharma General Store se mila. Unhone bola payment next Friday tak aa jayega, aur 20 carton cooking oil ka order diya..."'
                  className="w-full rounded-xl border border-ink-200 bg-ink-50/40 px-3.5 py-2.5 text-sm text-ink-800 placeholder:text-ink-400 focus:bg-white focus:border-brand-600 transition"
                />
              )}
            </div>

            {/* Submit bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-ink-400">
                Supports `.mp3`, `.wav`, `.webm`, `.m4a`, and `.ogg` files up to 8 minutes.
              </p>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canSubmit}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:bg-ink-200 disabled:text-ink-400 text-white text-sm font-medium transition shadow-subtle"
              >
                Create Visit Report
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
