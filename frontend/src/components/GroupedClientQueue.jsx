import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, ArrowRight } from 'lucide-react';

function splitClientEntry(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;

  // Backend uses "Client — Summary" for highlights and "Client: Detail" for risks/actions
  const emDashIdx = text.indexOf(' — ');
  if (emDashIdx > 0 && emDashIdx < 60) {
    return {
      client: text.slice(0, emDashIdx).trim(),
      detail: text.slice(emDashIdx + 3).trim(),
    };
  }

  const colonIdx = text.indexOf(': ');
  if (colonIdx > 0 && colonIdx < 60) {
    return {
      client: text.slice(0, colonIdx).trim(),
      detail: text.slice(colonIdx + 2).trim(),
    };
  }

  return {
    client: 'General',
    detail: text,
  };
}

export function groupItemsByClient(items) {
  const map = new Map();
  for (const raw of Array.isArray(items) ? items : []) {
    const parsed = splitClientEntry(raw);
    if (!parsed) continue;
    const key = parsed.client.toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        key,
        client: parsed.client,
        details: [],
      });
    }
    map.get(key).details.push(parsed.detail);
  }
  return Array.from(map.values());
}

const TONE_STYLES = {
  rose: {
    border: 'border-rose-200/80',
    headerText: 'text-rose-700',
    badge: 'bg-rose-50 text-rose-700',
    rowOpen: 'bg-rose-50/45 border-rose-200/80',
    bullet: 'bg-rose-500',
    itemBadge: 'bg-rose-100 text-rose-800',
  },
  emerald: {
    border: 'border-emerald-200/80',
    headerText: 'text-emerald-700',
    badge: 'bg-emerald-50 text-emerald-700',
    rowOpen: 'bg-emerald-50/45 border-emerald-200/80',
    bullet: 'bg-emerald-500',
    itemBadge: 'bg-emerald-100 text-emerald-800',
  },
  neutral: {
    border: 'border-ink-200',
    headerText: 'text-ink-600',
    badge: 'bg-ink-100 text-ink-700',
    rowOpen: 'bg-ink-50/70 border-ink-200',
    bullet: 'bg-brand-600',
    itemBadge: 'bg-ink-200/70 text-ink-800',
  },
};

export default function GroupedClientQueue({
  title,
  icon: Icon,
  iconClassName = '',
  tone = 'neutral',
  items = [],
  emptyText = 'Nothing to show.',
  hosts = [],
  onOpenClient,
}) {
  const [expanded, setExpanded] = useState({});
  const groups = useMemo(() => groupItemsByClient(items), [items]);
  const styles = TONE_STYLES[tone] || TONE_STYLES.neutral;

  const hostKeyByName = useMemo(() => {
    const m = new Map();
    for (const h of Array.isArray(hosts) ? hosts : []) {
      if (h?.host_name && h?.host_key) {
        m.set(h.host_name.trim().toLowerCase(), h.host_key);
      }
    }
    return m;
  }, [hosts]);

  const toggle = (key) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div
      className={`rounded-2xl border ${styles.border} bg-white p-4 sm:p-5 shadow-subtle flex flex-col gap-3`}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-2">
        <h2
          className={`text-xs font-semibold uppercase tracking-wider ${styles.headerText} flex items-center gap-1.5`}
        >
          {Icon && <Icon className={`w-3.5 h-3.5 ${iconClassName}`} />}
          {title}
        </h2>
        <span
          className={`text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-full ${styles.badge}`}
          title={`${groups.length} client(s), ${items.length} item(s)`}
        >
          {groups.length} {groups.length === 1 ? 'client' : 'clients'}
        </span>
      </div>

      {/* Grouped Accordion List */}
      {groups.length === 0 ? (
        <p className="text-xs text-ink-400">{emptyText}</p>
      ) : (
        <div className="space-y-2">
          {groups.map((group) => {
            const isOpen = Boolean(expanded[group.key]);
            const hostKey = hostKeyByName.get(group.key) || null;
            return (
              <div
                key={group.key}
                className={`rounded-xl border transition overflow-hidden ${
                  isOpen
                    ? styles.rowOpen
                    : 'border-ink-100 bg-ink-50/40 hover:border-ink-200 hover:bg-ink-50/80'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggle(group.key)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
                  aria-expanded={isOpen}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-ink-500 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-ink-400 shrink-0" />
                    )}
                    <span className="text-xs sm:text-[13px] font-semibold text-ink-900 truncate">
                      {group.client}
                    </span>
                  </div>

                  <span
                    className={`text-[10px] font-semibold tabular-nums px-2 py-0.5 rounded-full shrink-0 ${styles.itemBadge}`}
                  >
                    {group.details.length}
                  </span>
                </button>

                {isOpen && (
                  <div className="px-3.5 pb-3 pt-1 border-t border-ink-200/50 bg-white/85 space-y-2.5">
                    <ul className="space-y-2">
                      {group.details.map((detail, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-xs text-ink-700 leading-relaxed"
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${styles.bullet}`}
                          />
                          <span>{detail}</span>
                        </li>
                      ))}
                    </ul>

                    {onOpenClient && hostKey && (
                      <button
                        type="button"
                        onClick={() => onOpenClient(hostKey)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:text-brand-800 pt-0.5"
                      >
                        Open client record
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
