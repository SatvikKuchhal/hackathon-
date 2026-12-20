import React, { useState } from 'react';
import {
  Briefcase,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Copy,
  Check,
  Download,
  TrendingUp,
} from 'lucide-react';

export default function ManagerBriefing({ summary }) {
  const [copied, setCopied] = useState(false);

  if (!summary) return null;

  const {
    total_visits,
    open_promises_count,
    flagged_risks_count,
    missing_info_count,
    sentiment_breakdown,
    executive_brief,
    priority_risks,
    upcoming_actions,
    highlights,
  } = summary;

  const totalSentiment =
    (sentiment_breakdown?.positive || 0) +
    (sentiment_breakdown?.neutral || 0) +
    (sentiment_breakdown?.negative || 0);

  const buildTextReport = () => {
    const lines = [
      'FIELDNOTE AI — MANAGER FIELD BRIEFING',
      `Date: ${new Date().toLocaleDateString()}`,
      '',
      `SUMMARY: ${executive_brief}`,
      '',
      `Stats: ${total_visits} Visits | ${open_promises_count} Open Promises | ${flagged_risks_count} Flagged Risks | ${missing_info_count} Missing-Info Flags`,
      '',
      'FIELD HIGHLIGHTS:',
      ...(highlights.length ? highlights.map((h) => `- ${h}`) : ['- None yet']),
      '',
      'PRIORITY RISKS / OBJECTIONS:',
      ...(priority_risks.length ? priority_risks.map((r) => `- ${r}`) : ['- None']),
      '',
      'UPCOMING ACTIONS:',
      ...(upcoming_actions.length ? upcoming_actions.map((a) => `- ${a}`) : ['- None']),
    ];
    return lines.join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildTextReport());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownload = () => {
    const blob = new Blob([buildTextReport()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `manager-field-brief-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-indigo-600" />
            Manager Field Briefing
          </h2>
          <p className="text-sm text-slate-500">
            Auto-generated summary of what happened on the field across all logged visits.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Copied Brief
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Brief
              </>
            )}
          </button>
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition"
          >
            <Download className="w-3.5 h-3.5" />
            Export .txt
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-xs font-medium text-slate-500">Total Visits</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{total_visits}</p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3.5">
          <p className="text-xs font-medium text-emerald-700">Open Promises</p>
          <p className="text-2xl font-bold text-emerald-800 mt-1">
            {open_promises_count}
          </p>
        </div>
        <div className="rounded-xl border border-rose-100 bg-rose-50/70 p-3.5">
          <p className="text-xs font-medium text-rose-700">Flagged Risks</p>
          <p className="text-2xl font-bold text-rose-800 mt-1">
            {flagged_risks_count}
          </p>
        </div>
        <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3.5">
          <p className="text-xs font-medium text-amber-700">Missing-Info Flags</p>
          <p className="text-2xl font-bold text-amber-800 mt-1">
            {missing_info_count}
          </p>
        </div>
      </div>

      {/* Executive Summary */}
      <div className="rounded-xl bg-slate-900 text-white p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-indigo-300 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" />
            Executive Digest
          </span>
          {totalSentiment > 0 && (
            <span className="text-xs text-slate-300">
              {sentiment_breakdown.positive} pos · {sentiment_breakdown.neutral} neu ·{' '}
              {sentiment_breakdown.negative} neg
            </span>
          )}
        </div>
        <p className="text-sm text-slate-100 leading-relaxed">{executive_brief}</p>
      </div>

      {/* Three detail panels */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="border border-slate-200 rounded-xl p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 flex items-center gap-1.5 mb-2.5">
            <ClipboardList className="w-3.5 h-3.5 text-indigo-600" />
            What Happened Today
          </h3>
          {highlights.length ? (
            <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
              {highlights.map((h, i) => (
                <li key={i} className="pb-2 border-b border-slate-100 last:border-0 last:pb-0">
                  {h}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No visit highlights yet.</p>
          )}
        </div>

        <div className="border border-rose-100 bg-rose-50/30 rounded-xl p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-rose-700 flex items-center gap-1.5 mb-2.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            Priority Risks & Objections
          </h3>
          {priority_risks.length ? (
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
              {priority_risks.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No risks flagged across visits.</p>
          )}
        </div>

        <div className="border border-emerald-100 bg-emerald-50/30 rounded-xl p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-700 flex items-center gap-1.5 mb-2.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Manager Follow-up Queue
          </h3>
          {upcoming_actions.length ? (
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
              {upcoming_actions.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No upcoming actions queued.</p>
          )}
        </div>
      </div>
    </div>
  );
}
