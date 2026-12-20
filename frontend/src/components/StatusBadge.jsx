import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { formatRoleLabel, formatSentimentLabel, formatTrendLabel } from '../lib/format.js';

export function SentimentBadge({ sentiment }) {
  const styles = {
    positive: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
    neutral: 'bg-ink-100 text-ink-600 ring-ink-500/15',
    negative: 'bg-rose-50 text-rose-700 ring-rose-600/15',
  };
  const dot = {
    positive: 'bg-emerald-500',
    neutral: 'bg-ink-400',
    negative: 'bg-rose-500',
  };
  const key = sentiment === 'positive' || sentiment === 'negative' ? sentiment : 'neutral';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset ${styles[key]}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dot[key]}`} />
      {formatSentimentLabel(key)}
    </span>
  );
}

export function RoleBadge({ role }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-ink-100 text-ink-600 ring-1 ring-inset ring-ink-200">
      {formatRoleLabel(role)}
    </span>
  );
}

export function TrendBadge({ trend }) {
  const cfg = {
    improving: {
      icon: TrendingUp,
      className: 'text-emerald-700 bg-emerald-50 ring-emerald-600/15',
    },
    declining: {
      icon: TrendingDown,
      className: 'text-rose-700 bg-rose-50 ring-rose-600/15',
    },
    stable: {
      icon: Minus,
      className: 'text-ink-600 bg-ink-100 ring-ink-500/15',
    },
  };
  const key = trend === 'improving' || trend === 'declining' ? trend : 'stable';
  const Icon = cfg[key].icon;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ring-1 ring-inset ${cfg[key].className}`}
    >
      <Icon className="w-3 h-3" />
      {formatTrendLabel(key)}
    </span>
  );
}
