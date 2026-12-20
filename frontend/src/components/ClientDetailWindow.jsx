import React, { useEffect, useState } from 'react';
import {
  X,
  Loader2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
  ArrowRight,
  Clock,
  Users,
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Package,
  MessageSquareText,
  Phone,
  MessageCircle,
} from 'lucide-react';
import { api } from '../lib/api.js';
import ActivityCalendar from './ActivityCalendar.jsx';
import { RoleBadge, SentimentBadge, TrendBadge } from './StatusBadge.jsx';
import {
  formatDateShort,
  formatDateTime,
  formatDuration,
  formatSpeakerMode,
} from '../lib/format.js';
import {
  applyVisitsOverlay,
  buildTelUrl,
  buildWhatsAppUrl,
  getClientPhone,
  isPromiseDone,
  saveClientPhone,
  togglePromiseDone,
} from '../lib/localStore.js';

export default function ClientDetailWindow({
  hostKey,
  onClose,
  onSelectVisit,
  perspective = 'visitor',
}) {
  const [host, setHost] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview'); // overview | calendar
  const [expandedIds, setExpandedIds] = useState({});
  const [rawIds, setRawIds] = useState({});
  const [phone, setPhone] = useState('');
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [, setTick] = useState(0);
  const bump = () => setTick((t) => t + 1);

  useEffect(() => {
    if (!hostKey) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    setActiveTab('overview');
    setExpandedIds({});
    setRawIds({});
    const savedPhone = getClientPhone(hostKey);
    setPhone(savedPhone);
    setPhoneDraft(savedPhone);
    setEditingPhone(false);

    api
      .getHost(hostKey)
      .then((data) => {
        if (cancelled) return;
        const resolved = data?.host || data;
        setHost(resolved);
        // Auto-expand the most recent visit so context is visible immediately
        if (resolved?.visits?.[0]?.id) {
          setExpandedIds({ [resolved.visits[0].id]: true });
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load client details.');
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

  const visits = applyVisitsOverlay(Array.isArray(host?.visits) ? host.visits : []);
  const latestVisit = visits[0] || null;
  const handleSavePhone = () => {
    const saved = saveClientPhone(hostKey, phoneDraft);
    setPhone(saved);
    setEditingPhone(false);
  };
  const waHref = buildWhatsAppUrl(
    phone,
    latestVisit?.follow_up_message_hi_en || `Namaste ${host?.host_name || ''}, following up on our recent visit.`
  );
  const telHref = buildTelUrl(phone);
  const hostPromises =
    Array.isArray(host?.host_promises) && host.host_promises.length > 0
      ? host.host_promises
      : [];
  const visitorPromises =
    Array.isArray(host?.visitor_promises) && host.visitor_promises.length > 0
      ? host.visitor_promises
      : [];
  const fallbackPromises =
    hostPromises.length === 0 && visitorPromises.length === 0 && Array.isArray(host?.open_promises)
      ? host.open_promises
      : [];
  const activeRisks = Array.isArray(host?.active_risks) ? host.active_risks : [];

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleRaw = (id) => {
    setRawIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-ink-950/55 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-window-title"
    >
      <div className="w-full max-w-6xl max-h-[94vh] bg-[#F8F9FB] rounded-2xl border border-ink-200 shadow-elevated flex flex-col overflow-hidden animate-fade-up">
        {/* Window Header */}
        <div className="bg-white border-b border-ink-200 px-5 sm:px-6 py-4 flex flex-col gap-3 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
                {perspective === 'visitor' ? 'Client Brief · Before You Walk In' : 'Client Record & Timeline'}
              </p>
              <h2
                id="client-window-title"
                className="text-xl sm:text-2xl font-bold tracking-tight text-ink-900 truncate"
              >
                {host?.host_name || 'Loading client...'}
              </h2>
              {host && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <RoleBadge role={host.role} />
                  <SentimentBadge sentiment={host.latest_sentiment} />
                  <TrendBadge trend={host.sentiment_trend} />
                  <span className="text-xs font-medium text-ink-500 bg-ink-100 px-2.5 py-0.5 rounded-full">
                    {host.visit_count} {host.visit_count === 1 ? 'visit' : 'visits'}
                  </span>
                  {host.first_visited && (
                    <span className="text-xs text-ink-400">
                      Since {formatDateShort(host.first_visited)}
                    </span>
                  )}
                  {host.visitors?.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs text-ink-500">
                      <Users className="w-3.5 h-3.5 text-ink-400" />
                      {host.visitors.join(', ')}
                    </span>
                  )}
                </div>
              )}

              {/* Saved Client Phone + 1-tap WhatsApp / Call */}
              {host && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {editingPhone ? (
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        type="tel"
                        value={phoneDraft}
                        onChange={(e) => setPhoneDraft(e.target.value)}
                        placeholder="Client mobile number"
                        className="h-8 w-44 rounded-lg border border-ink-300 bg-white px-2.5 text-xs text-ink-900"
                      />
                      <button
                        type="button"
                        onClick={handleSavePhone}
                        className="h-8 px-2.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-medium"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPhone(false)}
                        className="h-8 px-2 rounded-lg text-xs text-ink-500 hover:bg-ink-100"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      {phone ? (
                        <>
                          <a
                            href={telHref}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-ink-100 hover:bg-ink-200 text-xs font-medium text-ink-800 tabular-nums transition"
                          >
                            <Phone className="w-3 h-3 text-ink-600" />
                            {phone}
                          </a>
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition"
                          >
                            <MessageCircle className="w-3 h-3" />
                            WhatsApp
                          </a>
                        </>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setPhoneDraft(phone);
                          setEditingPhone(true);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-brand-700 hover:bg-brand-50 transition"
                      >
                        <Phone className="w-3 h-3" />
                        {phone ? 'Edit number' : '+ Add client phone'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-ink-400 hover:text-ink-900 hover:bg-ink-100 transition shrink-0"
              aria-label="Close client window"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Window Tabs */}
          {host && (
            <div className="inline-flex items-center rounded-xl bg-ink-100 p-1 text-xs font-medium self-start">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition ${
                  activeTab === 'overview'
                    ? 'bg-white text-ink-900 shadow-subtle'
                    : 'text-ink-500 hover:text-ink-800'
                }`}
              >
                <MessageSquareText className="w-3.5 h-3.5" />
                Summary & Conversations ({visits.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('calendar')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition ${
                  activeTab === 'calendar'
                    ? 'bg-white text-ink-900 shadow-subtle'
                    : 'text-ink-500 hover:text-ink-800'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                Client Calendar
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center gap-2.5 text-ink-400">
              <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
              <span className="text-xs">Loading complete client record...</span>
            </div>
          ) : error ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : host && activeTab === 'calendar' ? (
            <ActivityCalendar
              visits={visits}
              compact
              hideClientButton
              showVisitorName={perspective === 'manager'}
              onSelectVisit={(visit) => {
                setActiveTab('overview');
                setExpandedIds((prev) => ({ ...prev, [visit.id]: true }));
              }}
            />
          ) : host ? (
            <div className="space-y-6">
              {/* Top Context Grid */}
              <div className="grid lg:grid-cols-12 gap-4 items-start">
                {/* Previous conversation summary + next step */}
                <div className="lg:col-span-7 space-y-3">
                  {latestVisit?.summary && (
                    <div className="rounded-2xl bg-white border border-ink-200 p-5 shadow-subtle space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
                        Latest conversation summary · {formatDateShort(host.last_visited)}
                      </p>
                      <p className="text-sm text-ink-800 leading-relaxed">
                        {latestVisit.summary}
                      </p>
                    </div>
                  )}

                  {host.next_action && (
                    <div className="rounded-2xl border border-brand-200 bg-brand-50/60 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <ArrowRight className="w-4 h-4 text-brand-700 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-800">
                            Planned next step
                          </p>
                          <p className="text-sm font-medium text-ink-900 mt-0.5">
                            {host.next_action}
                          </p>
                        </div>
                      </div>
                      {host.due_date && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('calendar')}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-800 bg-white border border-brand-200 hover:bg-brand-100/50 px-3 py-1.5 rounded-lg whitespace-nowrap self-start sm:self-center transition"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          Due {formatDateShort(host.due_date)}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Promises & Concerns */}
                <div className="lg:col-span-5 grid sm:grid-cols-2 lg:grid-cols-1 gap-3">
                  <div className="rounded-2xl border border-ink-200 bg-white p-4 shadow-subtle space-y-2.5">
                    <div className="grid grid-cols-1 gap-3">
                      <div>
                        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5 mb-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Client Promises
                        </h3>
                        {hostPromises.length > 0 ? (
                          <ul className="space-y-1.5 text-xs text-ink-700">
                            {hostPromises.map((p, i) => {
                              const done = isPromiseDone(latestVisit?.id || hostKey, 'host', p);
                              return (
                                <li key={i} className="flex items-start gap-2">
                                  <input
                                    type="checkbox"
                                    checked={done}
                                    onChange={() => {
                                      togglePromiseDone(latestVisit?.id || hostKey, 'host', p);
                                      bump();
                                    }}
                                    className="mt-0.5 w-3.5 h-3.5 rounded border-ink-300 text-emerald-600 cursor-pointer shrink-0"
                                  />
                                  <span className={done ? 'line-through text-ink-400' : ''}>{p}</span>
                                </li>
                              );
                            })}
                          </ul>
                        ) : fallbackPromises.length > 0 ? (
                          <ul className="space-y-1.5 text-xs text-ink-700">
                            {fallbackPromises.map((p, i) => {
                              const done = isPromiseDone(latestVisit?.id || hostKey, 'general', p);
                              return (
                                <li key={i} className="flex items-start gap-2">
                                  <input
                                    type="checkbox"
                                    checked={done}
                                    onChange={() => {
                                      togglePromiseDone(latestVisit?.id || hostKey, 'general', p);
                                      bump();
                                    }}
                                    className="mt-0.5 w-3.5 h-3.5 rounded border-ink-300 text-emerald-600 cursor-pointer shrink-0"
                                  />
                                  <span className={done ? 'line-through text-ink-400' : ''}>{p}</span>
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="text-xs text-ink-400">No open client promises.</p>
                        )}
                      </div>

                      {visitorPromises.length > 0 && (
                        <div className="pt-2.5 border-t border-ink-100">
                          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 flex items-center gap-1.5 mb-1.5">
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            Agent Promises
                          </h3>
                          <ul className="space-y-1.5 text-xs text-ink-700">
                            {visitorPromises.map((p, i) => {
                              const done = isPromiseDone(latestVisit?.id || hostKey, 'visitor', p);
                              return (
                                <li key={i} className="flex items-start gap-2">
                                  <input
                                    type="checkbox"
                                    checked={done}
                                    onChange={() => {
                                      togglePromiseDone(latestVisit?.id || hostKey, 'visitor', p);
                                      bump();
                                    }}
                                    className="mt-0.5 w-3.5 h-3.5 rounded border-ink-300 text-emerald-600 cursor-pointer shrink-0"
                                  />
                                  <span className={done ? 'line-through text-ink-400' : ''}>{p}</span>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 space-y-1.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Active Concerns
                    </h3>
                    {activeRisks.length > 0 ? (
                      <ul className="space-y-1 text-xs text-ink-700 list-disc pl-4">
                        {activeRisks.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-ink-400">No active concerns flagged.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Expandable Conversation Timeline */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                    Past conversations ({visits.length}) — click any visit to expand
                  </h3>
                  {visits.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const allExpanded = visits.every((v) => expandedIds[v.id]);
                        if (allExpanded) {
                          setExpandedIds({});
                        } else {
                          const next = {};
                          visits.forEach((v) => {
                            next[v.id] = true;
                          });
                          setExpandedIds(next);
                        }
                      }}
                      className="text-xs font-medium text-brand-700 hover:text-brand-800"
                    >
                      {visits.every((v) => expandedIds[v.id]) ? 'Collapse all' : 'Expand all'}
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {visits.map((v, idx) => {
                    const isOpen = Boolean(expandedIds[v.id]);
                    const showRaw = Boolean(rawIds[v.id]);
                    const dur = formatDuration(v.duration_seconds);
                    const turns = Array.isArray(v.speaker_turns) ? v.speaker_turns : [];
                    const vHostPromises = Array.isArray(v.host_promises) ? v.host_promises : [];
                    const vVisitorPromises = Array.isArray(v.visitor_promises) ? v.visitor_promises : [];
                    const vOrders = Array.isArray(v.order_items) ? v.order_items : [];
                    const vRisks = Array.isArray(v.risks_or_objections) ? v.risks_or_objections : [];
                    const vFlags = Array.isArray(v.confidence_flags) ? v.confidence_flags : [];

                    return (
                      <div
                        key={v.id}
                        className={`rounded-2xl border bg-white overflow-hidden transition ${
                          isOpen ? 'border-brand-300 shadow-card' : 'border-ink-200 hover:border-ink-300 shadow-subtle'
                        }`}
                      >
                        {/* Collapsible Header */}
                        <button
                          type="button"
                          onClick={() => toggleExpand(v.id)}
                          className="w-full text-left px-4 sm:px-5 py-4 flex items-start justify-between gap-3 hover:bg-ink-50/50 transition"
                        >
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                  idx === 0
                                    ? 'bg-brand-100 text-brand-800'
                                    : 'bg-ink-100 text-ink-600'
                                }`}
                              >
                                {formatDateTime(v.created_at)}
                              </span>
                              <SentimentBadge sentiment={v.sentiment} />
                              {dur && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-ink-500">
                                  <Clock className="w-3 h-3" />
                                  {dur}
                                </span>
                              )}
                              {v.speaker_mode && (
                                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-ink-400">
                                  <Users className="w-3 h-3" />
                                  {formatSpeakerMode(v.speaker_mode)}
                                </span>
                              )}
                              {v.visitor_name && perspective === 'manager' && (
                                <span className="text-[11px] font-medium text-ink-500">
                                  · By {v.visitor_name}
                                </span>
                              )}
                            </div>

                            <p className="text-sm text-ink-800 leading-snug line-clamp-2">
                              {v.summary}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 mt-0.5">
                            {v.due_date && (
                              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                                Due {formatDateShort(v.due_date)}
                              </span>
                            )}
                            <span className="p-1 rounded-lg bg-ink-100 text-ink-600">
                              {isOpen ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </span>
                          </div>
                        </button>

                        {/* Expanded Conversation Details */}
                        {isOpen && (
                          <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-ink-100 space-y-4 bg-ink-50/30">
                            {/* Structured highlights */}
                            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                              <div className="rounded-xl border border-ink-100 bg-white p-3.5 space-y-1.5">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                                  Promises
                                </p>
                                {vHostPromises.length > 0 || vVisitorPromises.length > 0 ? (
                                  <ul className="space-y-1 text-xs text-ink-700 list-disc pl-4">
                                    {vHostPromises.map((p, i) => (
                                      <li key={`h-${i}`}>
                                        <span className="font-semibold">Client:</span> {p}
                                      </li>
                                    ))}
                                    {vVisitorPromises.map((p, i) => (
                                      <li key={`v-${i}`}>
                                        <span className="font-semibold">Agent:</span> {p}
                                      </li>
                                    ))}
                                  </ul>
                                ) : v.promises?.length > 0 ? (
                                  <ul className="space-y-1 text-xs text-ink-700 list-disc pl-4">
                                    {v.promises.map((p, i) => (
                                      <li key={i}>{p}</li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="text-xs text-ink-400">None mentioned</p>
                                )}
                              </div>

                              <div className="rounded-xl border border-ink-100 bg-white p-3.5 space-y-1.5">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-600 flex items-center gap-1">
                                  <Package className="w-3 h-3" />
                                  Orders / Items
                                </p>
                                {vOrders.length > 0 ? (
                                  <ul className="space-y-1 text-xs text-ink-700">
                                    {vOrders.map((o, i) => (
                                      <li key={i} className="flex justify-between gap-2">
                                        <span>{o.item}</span>
                                        <span className="font-semibold text-ink-900">{o.qty}</span>
                                      </li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="text-xs text-ink-400">None noted</p>
                                )}
                              </div>

                              <div className="rounded-xl border border-rose-100 bg-white p-3.5 space-y-1.5">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">
                                  Concerns / Objections
                                </p>
                                {vRisks.length > 0 ? (
                                  <ul className="space-y-1 text-xs text-ink-700 list-disc pl-4">
                                    {vRisks.map((r, i) => (
                                      <li key={i}>{r}</li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="text-xs text-ink-400">None flagged</p>
                                )}
                              </div>
                            </div>

                            {vFlags.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 mr-1">
                                  <AlertTriangle className="w-3 h-3" />
                                  Double-check:
                                </span>
                                {vFlags.map((f, i) => (
                                  <span
                                    key={i}
                                    className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-900"
                                  >
                                    {f}
                                  </span>
                                ))}
                              </div>
                            )}

                            {/* Full Conversation */}
                            <div className="rounded-xl border border-ink-200 bg-white p-4 space-y-3">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                                  Conversation
                                </p>
                                {turns.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => toggleRaw(v.id)}
                                    className="text-[11px] font-medium text-brand-700 hover:text-brand-800"
                                  >
                                    {showRaw ? 'Show speaker bubbles' : 'Show plain text'}
                                  </button>
                                )}
                              </div>

                              {turns.length > 0 && !showRaw ? (
                                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                                  {turns.map((turn, tIdx) => {
                                    const isVisitor = turn.speaker === 'Visitor';
                                    const isHost = turn.speaker === 'Host';
                                    return (
                                      <div
                                        key={tIdx}
                                        className={`flex flex-col ${isVisitor ? 'items-end' : 'items-start'}`}
                                      >
                                        <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-400 mb-0.5 px-1">
                                          {isVisitor ? 'Field Agent' : isHost ? 'Client' : 'Speaker'}
                                        </span>
                                        <div
                                          className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-xs sm:text-sm leading-relaxed ${
                                            isVisitor
                                              ? 'bg-ink-900 text-white rounded-br-sm'
                                              : isHost
                                                ? 'bg-ink-100 text-ink-800 rounded-bl-sm'
                                                : 'bg-ink-50 border border-ink-200 text-ink-700'
                                          }`}
                                        >
                                          {turn.text}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <p className="text-xs sm:text-sm text-ink-600 leading-relaxed whitespace-pre-wrap">
                                  {v.transcript || 'No transcript recorded.'}
                                </p>
                              )}
                            </div>

                            {onSelectVisit && (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectVisit(v);
                                    onClose();
                                  }}
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-800"
                                >
                                  Open full visit report & WhatsApp draft
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
