import React from 'react';
import { Trash2, Eye } from 'lucide-react';

const BADGE = {
  positive: 'bg-emerald-50 text-emerald-700',
  neutral: 'bg-slate-100 text-slate-700',
  negative: 'bg-rose-50 text-rose-700',
};

export default function VisitTable({ visits, activeId, onSelect, onDelete }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">
          Field Visit CRM Log ({visits.length})
        </h3>
        <span className="text-xs text-slate-400">Newest first</span>
      </div>

      {visits.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-400">
          No visits recorded yet. Record a voice note or load a demo sample above.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wide">
              <tr>
                <th className="px-5 py-2.5 font-medium">Client</th>
                <th className="px-4 py-2.5 font-medium">Role</th>
                <th className="px-4 py-2.5 font-medium">Summary</th>
                <th className="px-4 py-2.5 font-medium">Due</th>
                <th className="px-4 py-2.5 font-medium">Sentiment</th>
                <th className="px-4 py-2.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visits.map((v) => (
                <tr
                  key={v.id}
                  className={`hover:bg-slate-50 transition ${
                    activeId === v.id ? 'bg-indigo-50/40' : ''
                  }`}
                >
                  <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">
                    {v.client_name || 'Unnamed Client'}
                  </td>
                  <td className="px-4 py-3 uppercase text-slate-500 font-medium">
                    {v.role}
                  </td>
                  <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                    {v.summary}
                  </td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                    {v.due_date || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full font-medium capitalize ${
                        BADGE[v.sentiment] || BADGE.neutral
                      }`}
                    >
                      {v.sentiment}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                    <button
                      onClick={() => onSelect(v)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-indigo-600 hover:bg-indigo-50 font-medium"
                      title="Inspect report"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View
                    </button>
                    <button
                      onClick={() => onDelete(v.id)}
                      className="inline-flex items-center p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete visit"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
