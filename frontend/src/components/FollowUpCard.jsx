import React, { useState } from 'react';
import { Copy, Check, MessageCircle } from 'lucide-react';

export default function FollowUpCard({ visit }) {
  const [lang, setLang] = useState('hinglish');
  const [copied, setCopied] = useState(false);

  if (!visit) return null;

  const message =
    lang === 'hinglish'
      ? visit.follow_up_message_hi_en
      : visit.follow_up_message_en;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const waHref = `https://wa.me/?text=${encodeURIComponent(message || '')}`;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">
          Follow-up Message Draft
        </h3>
        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
          <button
            onClick={() => setLang('hinglish')}
            className={`px-2.5 py-1 rounded-md transition ${
              lang === 'hinglish'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Hinglish
          </button>
          <button
            onClick={() => setLang('english')}
            className={`px-2.5 py-1 rounded-md transition ${
              lang === 'english'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            English
          </button>
        </div>
      </div>

      <p className="text-sm text-slate-700 bg-emerald-50/60 border border-emerald-100 rounded-xl p-3.5 leading-relaxed">
        {message || 'No follow-up draft available.'}
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              Copied
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Copy Message
            </>
          )}
        </button>

        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          Send on WhatsApp
        </a>
      </div>
    </div>
  );
}
