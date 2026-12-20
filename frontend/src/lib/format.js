export const ROLE_LABELS = {
  fmcg: 'Retail & FMCG',
  pharma: 'Pharma',
  insurance: 'Insurance',
  general: 'General',
};

export const ROLE_OPTIONS = [
  { id: 'fmcg', label: 'Retail & FMCG', hint: 'Shop orders, payments & stock' },
  { id: 'pharma', label: 'Pharma', hint: 'Doctor calls & sample drops' },
  { id: 'insurance', label: 'Insurance', hint: 'Site surveys & claims' },
  { id: 'general', label: 'General', hint: 'Any client visit' },
];

export function formatRoleLabel(role) {
  return ROLE_LABELS[role] || 'General';
}

export function formatSentimentLabel(sentiment) {
  if (sentiment === 'positive') return 'Positive';
  if (sentiment === 'negative') return 'Needs Attention';
  return 'Neutral';
}

export function formatTrendLabel(trend) {
  if (trend === 'improving') return 'Improving';
  if (trend === 'declining') return 'Slipping';
  return 'Steady';
}

export function formatSpeakerMode(mode) {
  if (mode === 'diarized') return '2 voices separated';
  if (mode === 'inferred') return 'Speakers matched';
  return 'Single voice note';
}

export function formatDuration(seconds) {
  const num = Number(seconds);
  if (!Number.isFinite(num) || num <= 0) return null;
  const total = Math.round(num);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (mins === 0) return `${secs} sec`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function formatTimer(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const mins = String(Math.floor(total / 60)).padStart(2, '0');
  const secs = String(total % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function formatDateShort(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatRelativeDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const diffMs = Date.now() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDateShort(value);
}

export function getInitials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function isDueSoonOrOverdue(dueDate) {
  if (!dueDate) return false;
  const d = new Date(`${dueDate}T23:59:59`);
  if (Number.isNaN(d.getTime())) return false;
  const diffDays = (d.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  return diffDays <= 7;
}

export function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toDateKey(value) {
  if (!value) return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatMonthYear(year, monthIndex) {
  const d = new Date(year, monthIndex, 1);
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function formatDateKeyLong(dateKey) {
  if (!dateKey) return '—';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getMonthCalendarCells(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, monthIndex, 0).getDate();

  const cells = [];

  for (let i = startWeekday - 1; i >= 0; i -= 1) {
    const day = daysInPrevMonth - i;
    const prevDate = new Date(year, monthIndex - 1, day);
    cells.push({
      dateKey: toDateKey(prevDate),
      day,
      inCurrentMonth: false,
    });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const curDate = new Date(year, monthIndex, day);
    cells.push({
      dateKey: toDateKey(curDate),
      day,
      inCurrentMonth: true,
    });
  }

  while (cells.length % 7 !== 0) {
    const nextDay = cells.length - (startWeekday + daysInMonth) + 1;
    const nextDate = new Date(year, monthIndex + 1, nextDay);
    cells.push({
      dateKey: toDateKey(nextDate),
      day: nextDay,
      inCurrentMonth: false,
    });
  }

  return cells;
}

export function getDueStatus(dateKey) {
  if (!dateKey) return 'none';
  const today = getTodayKey();
  if (dateKey < today) return 'overdue';
  if (dateKey === today) return 'today';
  return 'upcoming';
}
