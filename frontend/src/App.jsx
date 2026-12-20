import React, { useEffect, useMemo, useState } from 'react';
import { Mic2, Briefcase, Server, WifiOff } from 'lucide-react';
import VoiceRecorder from './components/VoiceRecorder.jsx';
import ReportCard from './components/ReportCard.jsx';
import FollowUpCard from './components/FollowUpCard.jsx';
import ManagerBriefing from './components/ManagerBriefing.jsx';
import VisitTable from './components/VisitTable.jsx';
import { SAMPLE_VISITS } from './data/mockResponse.js';
import {
  buildManagerSummary,
  extractVisitLocally,
} from './lib/prototypeEngine.js';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
const STORAGE_KEY = 'fieldnote_ai_visits_v1';

export default function App() {
  const [tab, setTab] = useState('rep');
  const [visits, setVisits] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch {
      // ignore
    }
    return SAMPLE_VISITS;
  });
  const [samples, setSamples] = useState(SAMPLE_VISITS);
  const [activeVisit, setActiveVisit] = useState(SAMPLE_VISITS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [backendStatus, setBackendStatus] = useState({
    online: false,
    provider: 'browser-prototype',
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(visits));
    } catch {
      // ignore
    }
  }, [visits]);

  useEffect(() => {
    let cancelled = false;
    async function checkBackend() {
      try {
        const res = await fetch(`${API_BASE}/api/health`);
        if (!res.ok) return;
        const health = await res.json();
        if (cancelled) return;
        setBackendStatus({ online: true, provider: health.provider || 'connected' });

        const [visitsRes, samplesRes] = await Promise.all([
          fetch(`${API_BASE}/api/visits`),
          fetch(`${API_BASE}/api/samples`),
        ]);
        if (visitsRes.ok) {
          const data = await visitsRes.json();
          if (!cancelled && Array.isArray(data.visits) && data.visits.length) {
            setVisits(data.visits);
            setActiveVisit(data.visits[0]);
          }
        }
        if (samplesRes.ok) {
          const data = await samplesRes.json();
          if (!cancelled && Array.isArray(data.samples) && data.samples.length) {
            setSamples(data.samples);
          }
        }
      } catch {
        // Stay seamlessly in local browser prototype mode
      }
    }
    checkBackend();
    return () => {
      cancelled = true;
    };
  }, []);

  const managerSummary = useMemo(() => buildManagerSummary(visits), [visits]);

  const handleAnalyze = async ({ transcript, audioFile, role }) => {
    setError('');
    setLoading(true);
    try {
      let created;
      if (backendStatus.online) {
        const form = new FormData();
        if (audioFile && !transcript) {
          form.append('audio', audioFile);
        } else if (transcript) {
          form.append('transcript', transcript);
        } else if (audioFile) {
          form.append('audio', audioFile);
        }
        if (role && role !== 'general') form.append('role_hint', role);

        const res = await fetch(`${API_BASE}/api/analyze`, {
          method: 'POST',
          body: form,
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.detail || 'Backend analysis failed.');
        }
        created = await res.json();
      } else {
        if (!transcript) {
          throw new Error(
            'Audio-only transcription needs the FastAPI backend with a free GROQ_API_KEY or GEMINI_API_KEY. Speak live in Chrome/Edge or paste the transcript text.'
          );
        }
        created = extractVisitLocally(transcript, role);
      }

      setVisits((prev) => [created, ...prev]);
      setActiveVisit(created);
    } catch (err) {
      setError(err.message || 'Could not analyze this visit.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSample = (sample) => {
    setError('');
    setActiveVisit(sample);
    setVisits((prev) =>
      prev.some((v) => v.id === sample.id) ? prev : [sample, ...prev]
    );
  };

  const handleDelete = async (id) => {
    setVisits((prev) => {
      const next = prev.filter((v) => v.id !== id);
      if (activeVisit?.id === id) setActiveVisit(next[0] || null);
      return next;
    });
    if (backendStatus.online) {
      try {
        await fetch(`${API_BASE}/api/visits/${id}`, { method: 'DELETE' });
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <Mic2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">
                FieldNote AI
              </h1>
              <p className="text-[11px] text-slate-500">
                Hinglish Voice → Visit Report → Manager Briefing
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border bg-slate-50 border-slate-200 text-slate-600">
              {backendStatus.online ? (
                <>
                  <Server className="w-3.5 h-3.5 text-emerald-600" />
                  API: {backendStatus.provider}
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                  Prototype Mode (Local)
                </>
              )}
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-medium">
              <button
                onClick={() => setTab('rep')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                  tab === 'rep'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Mic2 className="w-3.5 h-3.5" />
                Field Rep
              </button>
              <button
                onClick={() => setTab('manager')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                  tab === 'manager'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                Manager Summary
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-sm px-4 py-3">
            {error}
          </div>
        )}

        {tab === 'rep' ? (
          <>
            <VoiceRecorder
              onAnalyze={handleAnalyze}
              onLoadSample={handleLoadSample}
              samples={samples}
              loading={loading}
              backendOnline={backendStatus.online}
            />

            {activeVisit && (
              <div className="grid lg:grid-cols-3 gap-5 items-start">
                <div className="lg:col-span-2">
                  <ReportCard visit={activeVisit} />
                </div>
                <div className="space-y-4">
                  <FollowUpCard visit={activeVisit} />
                  <div className="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-4 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                      Quick Manager Snapshot
                    </p>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {managerSummary.executive_brief}
                    </p>
                    <button
                      onClick={() => setTab('manager')}
                      className="text-xs font-semibold text-indigo-700 hover:text-indigo-900"
                    >
                      Open full Manager Briefing →
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <ManagerBriefing summary={managerSummary} />
        )}

        <VisitTable
          visits={visits}
          activeId={activeVisit?.id}
          onSelect={(v) => {
            setActiveVisit(v);
            setTab('rep');
          }}
          onDelete={handleDelete}
        />
      </main>
    </div>
  );
}
