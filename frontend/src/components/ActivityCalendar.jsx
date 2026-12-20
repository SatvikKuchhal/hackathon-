import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  ArrowRight,
  AlertCircle,
  User,
} from 'lucide-react';
import {
  formatDateKeyLong,
  formatDateTime,
  formatDuration,
  formatMonthYear,
  getDueStatus,
  getMonthCalendarCells,
  getTodayKey,
  toDateKey,
} from '../lib/format.js';
import { RoleBadge, SentimentBadge } from './StatusBadge.jsx';
import { isFollowUpDone } from '../lib/localStore.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function ActivityCalendar({
  visits = [],
  onSelectVisit,
  onOpenClient,
  title = 'Visit & Follow-up Calendar',
  subtitle = 'See every visit completed and every promised follow-up date at a glance.',
  showAgentFilter = false,
  agents = [],
  selectedAgentId = '',
  onAgentChange,
  compact = false,
  showVisitorName = false,
  hideClientButton = false,
}) {
  const todayKey = useMemo(() => getTodayKey(), []);
  const now = new Date();
  const [cursor, setCursor] = useState(() => ({
    year: now.getFullYear(),
    month: now.getMonth(),
  }));
  const [selectedDay, setSelectedDay] = useState(() => todayKey);

  // Build day -> { visits[], dueItems[] } maps
  const { visitsByDay, dueByDay, monthStats } = useMemo(() => {
    const vMap = new Map();
    const dMap = new Map();
    const monthPrefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}`;
    let monthVisits = 0;
    let monthDue = 0;
    let monthOverdue = 0;

    for (const v of visits) {
      const visitKey = toDateKey(v.created_at);
      if (visitKey) {
        if (!vMap.has(visitKey)) vMap.set(visitKey, []);
        vMap.get(visitKey).push(v);
        if (visitKey.startsWith(monthPrefix)) monthVisits += 1;
      }

      const dueKey = toDateKey(v.due_date);
      if (dueKey) {
        if (!dMap.has(dueKey)) dMap.set(dueKey, []);
        dMap.get(dueKey).push(v);
        if (dueKey.startsWith(monthPrefix)) {
          monthDue += 1;
          if (getDueStatus(dueKey) === 'overdue' && !isFollowUpDone(v.id)) monthOverdue += 1;
        }
      }
    }

    return {
      visitsByDay: vMap,
      dueByDay: dMap,
      monthStats: { monthVisits, monthDue, monthOverdue },
    };
  }, [visits, cursor]);

  const cells = useMemo(
    () => getMonthCalendarCells(cursor.year, cursor.month),
    [cursor.year, cursor.month]
  );

  const selectedVisits = visitsByDay.get(selectedDay) || [];
  const selectedDue = dueByDay.get(selectedDay) || [];

  const goPrevMonth = () => {
    setCursor((prev) =>
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const goNextMonth = () => {
    setCursor((prev) =>
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 }
    );
  };

  const goToday = () => {
    const t = new Date();
    setCursor({ year: t.getFullYear(), month: t.getMonth() });
    setSelectedDay(getTodayKey());
  };

  return (
    <div className="space-y-4">
      {/* Header bar (hidden in compact client calendar if no title) */}
      {!compact && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink-900">{title}</h1>
            <p className="text-sm text-ink-500 mt-0.5">{subtitle}</p>
          </div>

          {showAgentFilter && (
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-ink-400" />
              <select
                value={selectedAgentId}
                onChange={(e) => onAgentChange?.(e.target.value)}
                className="h-9 rounded-xl border border-ink-200 bg-white px-3 text-xs font-medium text-ink-700 shadow-subtle"
              >
                <option value="">All field agents</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.visit_count ?? 0})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Monthly KPI strip */}
      <div className={`grid gap-3 ${compact ? 'grid-cols-3' : 'grid-cols-3 max-w-2xl'}`}>
        <div className="rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 shadow-subtle">
          <p className="text-[11px] font-medium text-ink-500">Visits this month</p>
          <p className="text-xl font-bold text-ink-900 tabular-nums mt-0.5">
            {monthStats.monthVisits}
          </p>
        </div>
        <div className="rounded-xl border border-brand-200/80 bg-brand-50/40 px-3.5 py-2.5 shadow-subtle">
          <p className="text-[11px] font-medium text-brand-800">Follow-ups due</p>
          <p className="text-xl font-bold text-brand-800 tabular-nums mt-0.5">
            {monthStats.monthDue}
          </p>
        </div>
        <div
          className={`rounded-xl border px-3.5 py-2.5 shadow-subtle ${
            monthStats.monthOverdue > 0
              ? 'border-rose-200 bg-rose-50/60'
              : 'border-ink-200 bg-white'
          }`}
        >
          <p
            className={`text-[11px] font-medium ${
              monthStats.monthOverdue > 0 ? 'text-rose-700' : 'text-ink-500'
            }`}
          >
            Past due
          </p>
          <p
            className={`text-xl font-bold tabular-nums mt-0.5 ${
              monthStats.monthOverdue > 0 ? 'text-rose-700' : 'text-ink-900'
            }`}
          >
            {monthStats.monthOverdue}
          </p>
        </div>
      </div>

      {/* Main Calendar + Day Agenda */}
      <div className={`grid gap-4 items-start ${compact ? 'lg:grid-cols-12' : 'lg:grid-cols-12'}`}>
        {/* Calendar Grid */}
        <div
          className={`${
            compact ? 'lg:col-span-7' : 'lg:col-span-8'
          } bg-white rounded-2xl border border-ink-200 shadow-card overflow-hidden`}
        >
          {/* Month Controls */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-ink-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-ink-100 text-ink-700 flex items-center justify-center">
                <CalendarIcon className="w-4 h-4" />
              </div>
              <h2 className="text-sm sm:text-base font-semibold text-ink-900">
                {formatMonthYear(cursor.year, cursor.month)}
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goToday}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-ink-600 hover:text-ink-900 hover:bg-ink-100 border border-ink-200 transition"
              >
                Today
              </button>
              <button
                type="button"
                onClick={goPrevMonth}
                className="p-1.5 rounded-lg text-ink-500 hover:text-ink-900 hover:bg-ink-100 transition"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                className="p-1.5 rounded-lg text-ink-500 hover:text-ink-900 hover:bg-ink-100 transition"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 border-b border-ink-100 bg-ink-50/60">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-ink-500"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="grid grid-cols-7 divide-x divide-y divide-ink-100">
            {cells.map((cell) => {
              const dayVisits = visitsByDay.get(cell.dateKey) || [];
              const dayDue = dueByDay.get(cell.dateKey) || [];
              const isToday = cell.dateKey === todayKey;
              const isSelected = cell.dateKey === selectedDay;
              const hasOverdue =
                dayDue.length > 0 &&
                getDueStatus(cell.dateKey) === 'overdue' &&
                dayDue.some((d) => !isFollowUpDone(d.id));
              const allDueDone = dayDue.length > 0 && dayDue.every((d) => isFollowUpDone(d.id));

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDay(cell.dateKey)}
                  className={`${
                    compact ? 'min-h-[68px] p-1.5' : 'min-h-[82px] sm:min-h-[96px] p-2'
                  } flex flex-col items-start justify-between text-left transition relative ${
                    isSelected
                      ? 'bg-brand-50/75 ring-2 ring-inset ring-brand-600/70 z-[1]'
                      : cell.inCurrentMonth
                        ? 'bg-white hover:bg-ink-50/80'
                        : 'bg-ink-50/40 text-ink-400 hover:bg-ink-100/50'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-medium tabular-nums ${
                      isToday
                        ? 'bg-ink-900 text-white font-semibold'
                        : isSelected
                          ? 'text-brand-900 font-semibold'
                          : cell.inCurrentMonth
                            ? 'text-ink-800'
                            : 'text-ink-400'
                    }`}
                  >
                    {cell.day}
                  </span>

                  <div className="w-full space-y-1 mt-1">
                    {dayVisits.length > 0 && (
                      <div className="w-full inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-brand-100/80 text-brand-900 text-[10px] font-semibold truncate">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-600 shrink-0" />
                        <span className="truncate">
                          {dayVisits.length} {dayVisits.length === 1 ? 'visit' : 'visits'}
                        </span>
                      </div>
                    )}
                    {dayDue.length > 0 && (
                      <div
                        className={`w-full inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold truncate ${
                          allDueDone
                            ? 'bg-emerald-100 text-emerald-800'
                            : hasOverdue
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            allDueDone
                              ? 'bg-emerald-600'
                              : hasOverdue
                                ? 'bg-rose-600'
                                : 'bg-amber-600'
                          }`}
                        />
                        <span className="truncate">
                          {allDueDone ? `${dayDue.length} done` : `${dayDue.length} due`}
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="px-4 sm:px-5 py-2.5 border-t border-ink-100 bg-ink-50/40 flex flex-wrap items-center gap-4 text-[11px] text-ink-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-brand-600" />
              Visits done
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-600" />
              Follow-up due
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-600" />
              Past due
            </span>
          </div>
        </div>

        {/* Selected Day Agenda */}
        <div
          className={`${
            compact ? 'lg:col-span-5' : 'lg:col-span-4'
          } bg-white rounded-2xl border border-ink-200 shadow-card overflow-hidden`}
        >
          <div className="px-4 sm:px-5 py-3.5 border-b border-ink-100 bg-ink-50/40">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
              {selectedDay === todayKey ? 'Today' : 'Selected day'}
            </p>
            <h3 className="text-sm font-semibold text-ink-900 mt-0.5">
              {formatDateKeyLong(selectedDay)}
            </h3>
          </div>

          <div className="p-4 space-y-4 max-h-[520px] overflow-y-auto">
            {selectedVisits.length === 0 && selectedDue.length === 0 ? (
              <div className="py-10 text-center space-y-1.5">
                <CalendarIcon className="w-6 h-6 text-ink-300 mx-auto" />
                <p className="text-xs font-medium text-ink-600">
                  Nothing logged on this day
                </p>
                <p className="text-[11px] text-ink-400">
                  Click any highlighted date to see visits or follow-ups.
                </p>
              </div>
            ) : (
              <>
                {/* Follow-ups Due on this day */}
                {selectedDue.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Follow-ups due ({selectedDue.length})
                    </p>
                    <div className="space-y-2">
                      {selectedDue.map((item) => {
                        const status = getDueStatus(selectedDay);
                        const done = isFollowUpDone(item.id);
                        return (
                          <div
                            key={`due-${item.id}`}
                            className={`rounded-xl border p-3 space-y-2 ${
                              done
                                ? 'border-emerald-200 bg-emerald-50/40'
                                : status === 'overdue'
                                  ? 'border-rose-200 bg-rose-50/40'
                                  : 'border-amber-200 bg-amber-50/40'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className={`text-xs font-semibold truncate ${done ? 'text-ink-500 line-through' : 'text-ink-900'}`}>
                                  {item.client_name || 'Unnamed Client'}
                                </p>
                                {showVisitorName && item.visitor_name && (
                                  <p className="text-[11px] text-ink-500">
                                    Agent: {item.visitor_name}
                                  </p>
                                )}
                              </div>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${
                                  done
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : status === 'overdue'
                                      ? 'bg-rose-100 text-rose-800'
                                      : status === 'today'
                                        ? 'bg-amber-200 text-amber-900'
                                        : 'bg-white border border-amber-200 text-amber-800'
                                }`}
                              >
                                {done
                                  ? 'Done'
                                  : status === 'overdue'
                                    ? 'Past due'
                                    : status === 'today'
                                      ? 'Due today'
                                      : 'Scheduled'}
                              </span>
                            </div>
                            <p className="text-xs text-ink-700 leading-relaxed">
                              {item.next_action || item.summary}
                            </p>
                            <div className="flex flex-wrap items-center gap-3 pt-0.5">
                              {!hideClientButton && onOpenClient && item.host_key && (
                                <button
                                  type="button"
                                  onClick={() => onOpenClient(item.host_key)}
                                  className="text-[11px] font-semibold text-brand-700 hover:text-brand-800"
                                >
                                  Open client →
                                </button>
                              )}
                              {onSelectVisit && (
                                <button
                                  type="button"
                                  onClick={() => onSelectVisit(item)}
                                  className="text-[11px] font-medium text-ink-600 hover:text-ink-900"
                                >
                                  View visit report
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Visits Completed on this day */}
                {selectedVisits.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Visits completed ({selectedVisits.length})
                    </p>
                    <div className="space-y-2">
                      {selectedVisits.map((v) => {
                        const dur = formatDuration(v.duration_seconds);
                        return (
                          <div
                            key={`visit-${v.id}`}
                            className="rounded-xl border border-ink-200 bg-white p-3 space-y-2 hover:border-ink-300 transition"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-ink-900 truncate">
                                  {v.client_name || 'Unnamed Client'}
                                </p>
                                <p className="text-[11px] text-ink-500 mt-0.5">
                                  {formatDateTime(v.created_at)}
                                  {showVisitorName && v.visitor_name ? ` · ${v.visitor_name}` : ''}
                                </p>
                              </div>
                              <SentimentBadge sentiment={v.sentiment} />
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <RoleBadge role={v.role} />
                              {dur && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-ink-500 bg-ink-100 px-2 py-0.5 rounded-full">
                                  <Clock className="w-3 h-3" />
                                  {dur}
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-ink-600 leading-relaxed line-clamp-3">
                              {v.summary}
                            </p>

                            <div className="flex flex-wrap items-center gap-3 pt-0.5">
                              {!hideClientButton && onOpenClient && v.host_key && (
                                <button
                                  type="button"
                                  onClick={() => onOpenClient(v.host_key)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:text-brand-800"
                                >
                                  Open client window
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                              {onSelectVisit && (
                                <button
                                  type="button"
                                  onClick={() => onSelectVisit(v)}
                                  className="text-[11px] font-medium text-ink-600 hover:text-ink-900"
                                >
                                  Full report
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
