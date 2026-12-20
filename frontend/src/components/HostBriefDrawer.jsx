import React, { useEffect, useState } from 'react';
import {
  X,
  Loader2,
  Calendar,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
  Clock,
  Users,
  AlertCircle,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { RoleBadge, SentimentBadge, TrendBadge } from './StatusBadge.jsx';
import { formatDateShort, formatDateTime, formatDuration } from '../lib/format.js';

export default function HostBriefDrawer({
  hostKey,
  onClose,
  onSelectVisit,
  perspective = 'visitor',
}) {
  const [host, setHost] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!hostKey) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    api
      .getHost(hostKey)
      .then((data) => {
        if (!cancelled) setHost(data?.host || data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load client history.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hostKey]);

  useEffect(() => {
    if (!hostKey) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hostKey, onClose]);

  if (!hostKey) return null;

  const visits = Array.isArray(host?.visits) ? host.visits : [];
  const latestVisit = visits[0] || null;
  const openPromises = Array.isArray(host?.open_promises) ? host.open_promises : [];
  const activeRisks = Array.isArray(host?.active_risks) ? host.active_risks : [];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink-950/40 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl bg-white h-full shadow-elevated border-l border-ink-200 flex flex-col animate-slide-in">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-ink-200 flex items-start justify-between gap-3 bg-white">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
              {perspective === 'visitor' ? 'Before You Walk In' : 'Client Timeline'}
            </p>
            <h2 className="text-lg font-bold text-ink-900 truncate mt-0.5">
              {host?.host_name || 'Loading client...'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-ink-400 hover:text-ink-800 hover:bg-ink-100 transition"
            aria-label="Close panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-ink-400 gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
              <span className="text-xs">Loading visit history...</span>
            </div>
          ) : error ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : host ? (
            <>
              {/* Quick meta */}
              <div className="flex flex-wrap items-center gap-2">
                <RoleBadge role={host.role} />
                <SentimentBadge sentiment={host.latest_sentiment} />
                <TrendBadge trend={host.sentiment_trend} />
                <span className="text-xs font-medium text-ink-500 bg-ink-100 px-2.5 py-0.5 rounded-full">
                  {host.visit_count} {host.visit_count === 1 ? 'visit' : 'visits'}
                </span>
              </div>

              {host.visitors?.length > 0 && (
                <div className="flex items-center gap-2 text-xs text-ink-500">
                  <Users className="w-3.5 h-3.5 text-ink-400" />
                  <span>Visited by: {host.visitors.join(', ')}</span>
                </div>
              )}

              {/* Last summary */}
              {latestVisit?.summary && (
                <div className="rounded-xl bg-brand-50/70 border border-brand-200/80 p-4 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-800">
                    Last visit summary · {formatDateShort(host.last_visited)}
                  </p>
                  <p className="text-sm text-ink-800 leading-relaxed">{latestVisit.summary}</p>
                </div>
              )}

              {/* Next action */}
              {host.next_action && (
                <div className="rounded-xl border border-ink-200 bg-ink-50/60 px-4 py-3 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <ArrowRight className="w-4 h-4 text-brand-700 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                        Planned next step
                      </p>
                      <p className="text-sm font-medium text-ink-900 mt-0.5">
                        {host.next_action}
                      </p>
                    </div>
                  </div>
                  {host.due_date && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-800 bg-white border border-brand-200 px-2 py-1 rounded-md whitespace-nowrap">
                      <Calendar className="w-3 h-3" />
                      {formatDateShort(host.due_date)}
                    </span>
                  )}
                </div>
              )}

              {/* Promises & Risks */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-ink-100 bg-white p-4">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5 mb-2">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Open promises
                  </h3>
                  {openPromises.length > 0 ? (
                    <ul className="space-y-1.5 text-xs text-ink-700 list-disc pl-4">
                      {openPromises.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-ink-400">No open promises.</p>
                  )}
                </div>

                <div className="rounded-xl border border-rose-100 bg-rose-50/35 p-4">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 flex items-center gap-1.5 mb-2">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Active concerns
                  </h3>
                  {activeRisks.length > 0 ? (
                    <ul className="space-y-1.5 text-xs text-ink-700 list-disc pl-4">
                      {activeRisks.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-ink-400">No concerns raised.</p>
                  )}
                </div>
              </div>

              {/* Chronological Visit History */}
              <div className="space-y-3 pt-2 border-t border-ink-100">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                  Visit history ({visits.length})
                </h3>
                <div className="space-y-3">
                  {visits.map((v, idx) => {
                    const dur = formatDuration(v.duration_seconds);
                    return (
                      <div
                        key={v.id}
                        className="relative pl-5 pb-1 border-l-2 border-ink-200 last:border-l-transparent"
                      >
                        <span
                          className={`absolute -left-[5px] top-1.5 w-2 h-2 rounded-full ${
                            idx === 0 ? 'bg-brand-600' : 'bg-ink-300'
                          }`}
                        />
                        <div className="rounded-xl border border-ink-200 bg-white p-3.5 hover:border-ink-300 transition space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-ink-500">
                              {formatDateTime(v.created_at)}
                              {v.visitor_name ? ` · ${v.visitor_name}` : ''}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {dur && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-ink-400">
                                  <Clock className="w-3 h-3" />
                                  {dur}
                                </span>
                              )}
                              <SentimentBadge sentiment={v.sentiment} />
                            </div>
                          </div>
                          <p className="text-xs sm:text-sm text-ink-700 leading-relaxed">
                            {v.summary}
                          </p>
                          {onSelectVisit && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectVisit(v);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
                            >
                              Open full report
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
