import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Package,
  ShieldAlert,
  ArrowRight,
  User,
} from 'lucide-react';

const SENTIMENT_STYLES = {
  positive: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  negative: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function ReportCard({ visit }) {
  if (!visit) return null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
              {visit.role}
            </span>
            <span
              className={`text-xs font-medium px-2.5 py-0.5 rounded-full border capitalize ${
                SENTIMENT_STYLES[visit.sentiment] || SENTIMENT_STYLES.neutral
              }`}
            >
              {visit.sentiment}
            </span>
            <span className="text-xs text-slate-400">
              {new Date(visit.created_at).toLocaleString()}
            </span>
          </div>
          <h3 className="text-lg font-semibold text-slate-900 mt-1.5 flex items-center gap-2">
            <User className="w-4 h-4 text-slate-400" />
            {visit.client_name || 'Unnamed Client'}
          </h3>
          <p className="text-xs text-slate-500">{visit.visit_type}</p>
        </div>

        {visit.due_date && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
            Due: {visit.due_date}
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="bg-indigo-50/60 border border-indigo-100 rounded-xl p-3.5">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 mb-1">
          Structured Summary
        </p>
        <p className="text-sm text-slate-800 leading-relaxed">{visit.summary}</p>
      </div>

      {/* Confidence flags */}
      {visit.confidence_flags?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {visit.confidence_flags.map((flag, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {flag}
            </span>
          ))}
        </div>
      )}

      {/* Grid of details */}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="border border-slate-100 rounded-xl p-3 bg-slate-50/50">
          <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wide flex items-center gap-1.5 mb-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Promises / Commitments
          </h4>
          {visit.promises?.length ? (
            <ul className="space-y-1 text-sm text-slate-700 list-disc pl-4">
              {visit.promises.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">None mentioned</p>
          )}
        </div>

        <div className="border border-slate-100 rounded-xl p-3 bg-slate-50/50">
          <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wide flex items-center gap-1.5 mb-2">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
            Risks / Objections
          </h4>
          {visit.risks_or_objections?.length ? (
            <ul className="space-y-1 text-sm text-slate-700 list-disc pl-4">
              {visit.risks_or_objections.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No risks flagged</p>
          )}
        </div>

        <div className="border border-slate-100 rounded-xl p-3 bg-slate-50/50">
          <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wide flex items-center gap-1.5 mb-2">
            <Package className="w-3.5 h-3.5 text-indigo-600" />
            Order / Items
          </h4>
          {visit.order_items?.length ? (
            <ul className="space-y-1 text-sm text-slate-700">
              {visit.order_items.map((o, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span>{o.item}</span>
                  <span className="font-medium text-slate-900">{o.qty}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No order items noted</p>
          )}
        </div>

        <div className="border border-slate-100 rounded-xl p-3 bg-slate-50/50">
          <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wide flex items-center gap-1.5 mb-2">
            <ArrowRight className="w-3.5 h-3.5 text-slate-700" />
            Next Action
          </h4>
          <p className="text-sm text-slate-800">
            {visit.next_action || 'Not specified'}
          </p>
        </div>
      </div>

      {/* Transcript */}
      <details className="pt-1">
        <summary className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer">
          View original Hinglish transcript
        </summary>
        <p className="mt-2 text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-3 leading-relaxed">
          {visit.transcript}
        </p>
      </details>
    </div>
  );
}
