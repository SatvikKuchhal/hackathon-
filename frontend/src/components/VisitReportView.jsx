import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Package,
  ShieldAlert,
  ArrowRight,
  Copy,
  Check,
  MessageCircle,
  History,
  Trash2,
  Clock,
  Users,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { RoleBadge, SentimentBadge } from './StatusBadge.jsx';
import {
  formatDateShort,
  formatDateTime,
  formatDuration,
  formatSpeakerMode,
} from '../lib/format.js';

export default function VisitReportView({
  visit,
  onOpenHost,
  onDelete,
  showVisitorName = false,
}) {
  const [followLang, setFollowLang] = useState('hinglish');
  const [copied, setCopied] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!visit) return null;

  const prev = visit.previous_visit_context;
  const isRevisit = Boolean(prev?.is_revisit);
  const hostPromises =
    Array.isArray(visit.host_promises) && visit.host_promises.length > 0
      ? visit.host_promises
      : [];
  const visitorPromises =
    Array.isArray(visit.visitor_promises) && visit.visitor_promises.length > 0
      ? visit.visitor_promises
      : [];
  const fallbackPromises =
    hostPromises.length === 0 && visitorPromises.length === 0 && Array.isArray(visit.promises)
      ? visit.promises
      : [];

  const speakerTurns = Array.isArray(visit.speaker_turns) ? visit.speaker_turns : [];
  const durationLabel = formatDuration(visit.duration_seconds);

  const followMessage =
    followLang === 'hinglish'
      ? visit.follow_up_message_hi_en
      : visit.follow_up_message_en;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(followMessage || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const waHref = `https://wa.me/?text=${encodeURIComponent(followMessage || '')}`;

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Returning Host Banner */}
      {isRevisit && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/75 p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-brand-700 text-white flex items-center justify-center shrink-0">
                <History className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-800">
                  Returning Client · Visit #{prev.visit_number || 2}
                </p>
                <p className="text-sm text-ink-800 mt-0.5 leading-snug">
                  Last visited {formatDateShort(prev.last_visited)}
                  {prev.last_summary ? ` — ${prev.last_summary}` : ''}
                </p>
              </div>
            </div>

            {onOpenHost && visit.host_key && (
              <button
                type="button"
                onClick={() => onOpenHost(visit.host_key)}
                className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-brand-200 text-xs font-semibold text-brand-800 hover:bg-brand-100/60 transition whitespace-nowrap"
              >
                Full history
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {(prev.previous_promises?.length > 0 || prev.previous_risks?.length > 0) && (
            <div className="grid sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-brand-200/70">
              {prev.previous_promises?.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold text-brand-800 mb-1">
                    Open from previous visit
                  </p>
                  <ul className="space-y-1 text-xs text-ink-700 list-disc pl-4">
                    {prev.previous_promises.slice(0, 3).map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {prev.previous_risks?.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold text-rose-700 mb-1">
                    Concerns raised last time
                  </p>
                  <ul className="space-y-1 text-xs text-ink-700 list-disc pl-4">
                    {prev.previous_risks.slice(0, 3).map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main Layout */}
      <div className="grid lg:grid-cols-3 gap-4 items-start">
        {/* Left: Primary Report Card */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-ink-200 shadow-card p-5 sm:p-6 space-y-5">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-ink-100">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <RoleBadge role={visit.role} />
                <SentimentBadge sentiment={visit.sentiment} />
                {durationLabel && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-500 bg-ink-100 px-2 py-0.5 rounded-full">
                    <Clock className="w-3 h-3" />
                    {durationLabel}
                  </span>
                )}
                {visit.speaker_mode && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-500 bg-ink-100 px-2 py-0.5 rounded-full">
                    <Users className="w-3 h-3" />
                    {formatSpeakerMode(visit.speaker_mode)}
                  </span>
                )}
              </div>

              <h3 className="text-xl font-bold tracking-tight text-ink-900 pt-1">
                {visit.client_name || 'Unnamed Client'}
              </h3>

              <p className="text-xs text-ink-500">
                {visit.visit_type || 'Field Visit'} · {formatDateTime(visit.created_at)}
                {showVisitorName && visit.visitor_name ? ` · Logged by ${visit.visitor_name}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {visit.due_date && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ink-50 border border-ink-200 text-xs font-medium text-ink-700">
                  <Calendar className="w-3.5 h-3.5 text-brand-700" />
                  Due {formatDateShort(visit.due_date)}
                </div>
              )}
              {onDelete && (
                confirmDelete ? (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        onDelete(visit.id);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700"
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2 py-1.5 rounded-lg text-xs text-ink-500 hover:bg-ink-100"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="p-2 rounded-lg text-ink-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    title="Delete visit"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )
              )}
            </div>
          </div>

          {/* Summary */}
          <div className="rounded-xl bg-ink-50 border border-ink-100 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500 mb-1.5">
              Visit Summary
            </p>
            <p className="text-sm text-ink-800 leading-relaxed">{visit.summary}</p>
          </div>

          {/* Confidence Flags (Honest checks) */}
          {visit.confidence_flags?.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Details to double-check
              </p>
              <div className="flex flex-wrap gap-1.5">
                {visit.confidence_flags.map((flag, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center px-2.5 py-1 rounded-full bg-white border border-amber-200/90 text-xs font-medium text-amber-900"
                  >
                    {flag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Host vs Visitor Promises */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-ink-100 bg-white p-4">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5 mb-2.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Client Promises
              </h4>
              {hostPromises.length > 0 ? (
                <ul className="space-y-1.5 text-sm text-ink-700 list-disc pl-4">
                  {hostPromises.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              ) : fallbackPromises.length > 0 ? (
                <ul className="space-y-1.5 text-sm text-ink-700 list-disc pl-4">
                  {fallbackPromises.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ink-400">No commitments mentioned by the client.</p>
              )}
            </div>

            <div className="rounded-xl border border-ink-100 bg-white p-4">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 flex items-center gap-1.5 mb-2.5">
                <ClipboardCheck className="w-3.5 h-3.5" />
                Your Promises
              </h4>
              {visitorPromises.length > 0 ? (
                <ul className="space-y-1.5 text-sm text-ink-700 list-disc pl-4">
                  {visitorPromises.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ink-400">No follow-up commitments made by you.</p>
              )}
            </div>
          </div>

          {/* Orders / Risks / Next Step */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-ink-100 bg-ink-50/40 p-4">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-ink-600 flex items-center gap-1.5 mb-2.5">
                <Package className="w-3.5 h-3.5 text-ink-500" />
                Orders & Items
              </h4>
              {visit.order_items?.length > 0 ? (
                <ul className="space-y-1.5 text-sm text-ink-700">
                  {visit.order_items.map((item, i) => (
                    <li
                      key={i}
                      className="flex items-center justify-between gap-2 pb-1.5 border-b border-ink-100 last:border-0 last:pb-0"
                    >
                      <span>{item.item}</span>
                      <span className="font-semibold text-ink-900 tabular-nums">{item.qty}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ink-400">No orders or items noted.</p>
              )}
            </div>

            <div className="rounded-xl border border-rose-100 bg-rose-50/35 p-4">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 flex items-center gap-1.5 mb-2.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                Risks & Objections
              </h4>
              {visit.risks_or_objections?.length > 0 ? (
                <ul className="space-y-1.5 text-sm text-ink-700 list-disc pl-4">
                  {visit.risks_or_objections.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ink-400">No concerns or objections flagged.</p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-ink-200 bg-white px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <ArrowRight className="w-4 h-4 text-brand-700 mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                  Next step
                </p>
                <p className="text-sm font-medium text-ink-900 mt-0.5">
                  {visit.next_action || 'No specific next step noted'}
                </p>
              </div>
            </div>
            {visit.due_date && (
              <span className="text-xs font-semibold text-brand-800 bg-brand-50 px-2.5 py-1 rounded-full whitespace-nowrap self-start sm:self-center">
                By {formatDateShort(visit.due_date)}
              </span>
            )}
          </div>

          {/* Conversation View (Speaker Turns) */}
          <div className="pt-2 border-t border-ink-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                Conversation transcript
              </h4>
              {speakerTurns.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowRaw((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-ink-500 hover:text-ink-800"
                >
                  {showRaw ? 'Show speaker bubbles' : 'Show plain text'}
                  {showRaw ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            {speakerTurns.length > 0 && !showRaw ? (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {speakerTurns.map((turn, i) => {
                  const isVisitor = turn.speaker === 'Visitor';
                  const isHost = turn.speaker === 'Host';
                  return (
                    <div
                      key={i}
                      className={`flex flex-col ${isVisitor ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-400 mb-1 px-1">
                        {isVisitor ? 'Field Agent' : isHost ? 'Client' : 'Speaker'}
                      </span>
                      <div
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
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
              <p className="text-xs sm:text-sm text-ink-600 bg-ink-50 border border-ink-100 rounded-xl p-4 leading-relaxed whitespace-pre-wrap">
                {visit.transcript || 'No transcript available.'}
              </p>
            )}
          </div>
        </div>

        {/* Right: WhatsApp Follow-up + Host Shortcut */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-ink-200 shadow-card p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink-900">
                WhatsApp Follow-up
              </h3>
              <div className="inline-flex rounded-lg bg-ink-100 p-0.5 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setFollowLang('hinglish')}
                  className={`px-2.5 py-1 rounded-md transition ${
                    followLang === 'hinglish'
                      ? 'bg-white text-ink-900 shadow-subtle'
                      : 'text-ink-500 hover:text-ink-800'
                  }`}
                >
                  Hinglish
                </button>
                <button
                  type="button"
                  onClick={() => setFollowLang('english')}
                  className={`px-2.5 py-1 rounded-md transition ${
                    followLang === 'english'
                      ? 'bg-white text-ink-900 shadow-subtle'
                      : 'text-ink-500 hover:text-ink-800'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 p-3.5 text-sm text-ink-800 leading-relaxed">
              {followMessage || 'No follow-up draft available for this visit.'}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!followMessage}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-ink-100 hover:bg-ink-200 disabled:opacity-50 text-ink-800 text-xs font-medium transition"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>

              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </a>
            </div>
          </div>

          {onOpenHost && visit.host_key && (
            <button
              type="button"
              onClick={() => onOpenHost(visit.host_key)}
              className="w-full text-left bg-white hover:bg-ink-50 rounded-2xl border border-ink-200 shadow-subtle p-4 transition group"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
                    <History className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-ink-900">
                      Before your next visit
                    </p>
                    <p className="text-[11px] text-ink-500">
                      View full timeline for {visit.client_name || 'this client'}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-ink-400 group-hover:text-brand-700 group-hover:translate-x-0.5 transition" />
              </div>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
