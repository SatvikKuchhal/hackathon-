import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Store,
  LogOut,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Copy,
  Check,
  Download,
  Search,
  Loader2,
  ArrowRight,
  X,
  RefreshCw,
} from 'lucide-react';
import BrandMark from './BrandMark.jsx';
import ClientDetailWindow from './ClientDetailWindow.jsx';
import ActivityCalendar from './ActivityCalendar.jsx';
import VisitReportView from './VisitReportView.jsx';
import { RoleBadge, SentimentBadge, TrendBadge } from './StatusBadge.jsx';
import { api } from '../lib/api.js';
import { applyVisitsOverlay } from '../lib/localStore.js';
import {
  formatDateShort,
  formatRelativeDate,
  getInitials,
} from '../lib/format.js';

export default function ManagerPortal({ user, onLogout }) {
  const [tab, setTab] = useState('overview'); // overview | calendar | team | clients
  const [summary, setSummary] = useState(null);
  const [visits, setVisits] = useState([]);
  const [hosts, setHosts] = useState([]);
  const [visitors, setVisitors] = useState([]);
  const [selectedVisitorId, setSelectedVisitorId] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const [search, setSearch] = useState('');
  const [drawerHostKey, setDrawerHostKey] = useState(null);
  const [modalVisit, setModalVisit] = useState(null);

  const loadAll = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const [summaryRes, visitsRes, hostsRes, visitorsRes] = await Promise.all([
          api.getManagerSummary(),
          api.getVisits(selectedVisitorId || undefined),
          api.getHosts(),
          api.getVisitors(),
        ]);
        setSummary(summaryRes || null);
        setVisits(applyVisitsOverlay(Array.isArray(visitsRes?.visits) ? visitsRes.visits : []));
        setHosts(Array.isArray(hostsRes?.hosts) ? hostsRes.hosts : []);
        setVisitors(Array.isArray(visitorsRes?.visitors) ? visitorsRes.visitors : []);
      } catch (err) {
        if (err.status === 401) {
          onLogout();
          return;
        }
        setError(err.message || 'Could not load team summary right now.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedVisitorId, onLogout]
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleDeleteVisit = async (id) => {
    try {
      await api.deleteVisit(id);
      if (modalVisit?.id === id) setModalVisit(null);
      loadAll({ silent: true });
    } catch (err) {
      setError(err.message || 'Could not delete this visit.');
    }
  };

  const buildTextBrief = () => {
    if (!summary) return '';
    const s = summary.sentiment_breakdown || { positive: 0, neutral: 0, negative: 0 };
    const lines = [
      'FIELDNOTE AI — MANAGER DAILY BRIEFING',
      `Date: ${new Date().toLocaleDateString('en-IN')}`,
      '',
      `OVERVIEW: ${summary.executive_brief || ''}`,
      '',
      `Totals: ${summary.total_visits || 0} Visits | ${summary.total_hosts || 0} Clients | ${summary.active_visitors_count || 0} Active Agents | ${summary.open_promises_count || 0} Open Promises | ${summary.flagged_risks_count || 0} Risks | ${summary.missing_info_count || 0} Details Missing`,
      `Mood: ${s.positive} positive · ${s.neutral} neutral · ${s.negative} needs attention`,
      '',
      'PRIORITY CONCERNS:',
      ...(summary.priority_risks?.length ? summary.priority_risks.map((r) => `- ${r}`) : ['- None flagged']),
      '',
      'NEXT STEPS:',
      ...(summary.upcoming_actions?.length ? summary.upcoming_actions.map((a) => `- ${a}`) : ['- None queued']),
      '',
      'VISIT HIGHLIGHTS:',
      ...(summary.highlights?.length ? summary.highlights.map((h) => `- ${h}`) : ['- None yet']),
    ];
    return lines.join('\n');
  };

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(buildTextBrief());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadBrief = () => {
    const blob = new Blob([buildTextBrief()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fieldnote-brief-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredVisits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return visits;
    return visits.filter(
      (v) =>
        (v.client_name || '').toLowerCase().includes(q) ||
        (v.visitor_name || '').toLowerCase().includes(q) ||
        (v.summary || '').toLowerCase().includes(q)
    );
  }, [visits, search]);

  const filteredHosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return hosts;
    return hosts.filter((h) => (h.host_name || '').toLowerCase().includes(q));
  }, [hosts, search]);

  const sentiment = summary?.sentiment_breakdown || { positive: 0, neutral: 0, negative: 0 };
  const totalSent = sentiment.positive + sentiment.neutral + sentiment.negative;
  const pct = (n) => (totalSent > 0 ? Math.round((n / totalSent) * 100) : 0);

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-ink-900">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-ink-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size="md" />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold tracking-tight text-ink-900 leading-tight truncate">
                FieldNote AI
              </p>
              <p className="text-[11px] text-ink-500">Manager Portal</p>
            </div>
          </div>

          {/* Desktop Nav */}
          <nav className="hidden md:inline-flex items-center rounded-xl bg-ink-100 p-1 text-xs font-medium">
            {[
              { id: 'overview', label: 'Overview', icon: LayoutDashboard },
              { id: 'calendar', label: 'Calendar', icon: CalendarDays },
              { id: 'team', label: 'Team', icon: Users },
              { id: 'clients', label: 'Clients', icon: Store },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setSearch('');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                    tab === item.id
                      ? 'bg-white text-ink-900 shadow-subtle'
                      : 'text-ink-500 hover:text-ink-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right user actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadAll({ silent: true })}
              className="p-2 rounded-lg text-ink-500 hover:text-ink-900 hover:bg-ink-100 transition"
              title="Refresh data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <div className="hidden md:flex items-center gap-2 pl-1">
              <div className="w-7 h-7 rounded-full bg-ink-900 text-white text-[11px] font-bold flex items-center justify-center">
                {getInitials(user.name)}
              </div>
              <span className="text-xs font-medium text-ink-700 max-w-[140px] truncate">
                {user.name}
              </span>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-ink-500 hover:text-ink-900 hover:bg-ink-100 transition"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:py-8 space-y-5 sm:space-y-6">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-2.5 text-ink-400">
            <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
            <span className="text-xs">Loading your team briefing...</span>
          </div>
        ) : tab === 'overview' ? (
          <>
            {/* Page Title + Actions */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-ink-900">
                  Team Field Briefing
                </h1>
                <p className="text-sm text-ink-500 mt-0.5">
                  Spot what needs attention first across all field visits.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyBrief}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-ink-200 hover:bg-ink-50 text-xs font-medium text-ink-700 transition shadow-subtle"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy brief
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBrief}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-ink-900 hover:bg-ink-800 text-white text-xs font-medium transition shadow-subtle"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export
                </button>
              </div>
            </div>

            {/* KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'Total Visits', value: summary?.total_visits ?? 0, tone: 'neutral' },
                { label: 'Clients Covered', value: summary?.total_hosts ?? 0, tone: 'neutral' },
                { label: 'Active Agents', value: summary?.active_visitors_count ?? 0, tone: 'brand' },
                { label: 'Open Promises', value: summary?.open_promises_count ?? 0, tone: 'emerald' },
                { label: 'Risks Flagged', value: summary?.flagged_risks_count ?? 0, tone: 'rose' },
                { label: 'Details Missing', value: summary?.missing_info_count ?? 0, tone: 'amber' },
              ].map((kpi) => {
                const valueColor = {
                  neutral: 'text-ink-900',
                  brand: 'text-brand-700',
                  emerald: 'text-emerald-700',
                  rose: 'text-rose-700',
                  amber: 'text-amber-700',
                }[kpi.tone];
                return (
                  <div
                    key={kpi.label}
                    className="rounded-2xl border border-ink-200 bg-white p-4 shadow-subtle"
                  >
                    <p className="text-[11px] font-medium text-ink-500">{kpi.label}</p>
                    <p className={`text-2xl font-bold tracking-tight tabular-nums mt-1 ${valueColor}`}>
                      {kpi.value}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Executive Digest */}
            <div className="rounded-2xl bg-ink-900 text-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-200">
                  Daily Summary
                </p>
                {totalSent > 0 && (
                  <span className="text-xs text-ink-300 tabular-nums">
                    {sentiment.positive} positive · {sentiment.neutral} neutral ·{' '}
                    {sentiment.negative} needs attention
                  </span>
                )}
              </div>
              <p className="text-sm sm:text-[15px] text-ink-100 leading-relaxed max-w-4xl">
                {summary?.executive_brief ||
                  'No visits have been logged yet. Once your field agents start recording conversations, your daily briefing will appear here automatically.'}
              </p>
              {totalSent > 0 && (
                <div className="flex h-2 w-full rounded-full overflow-hidden bg-white/10" aria-hidden="true">
                  <div
                    className="bg-emerald-500 transition-all"
                    style={{ width: `${pct(sentiment.positive)}%` }}
                  />
                  <div
                    className="bg-ink-400 transition-all"
                    style={{ width: `${pct(sentiment.neutral)}%` }}
                  />
                  <div
                    className="bg-rose-500 transition-all"
                    style={{ width: `${pct(sentiment.negative)}%` }}
                  />
                </div>
              )}
            </div>

            {/* Attention Queue */}
            <div className="grid lg:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-rose-200/80 bg-white p-4 sm:p-5 shadow-subtle space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-rose-700 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Priority Concerns
                  </h2>
                  <span className="text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
                    {summary?.priority_risks?.length || 0}
                  </span>
                </div>
                {summary?.priority_risks?.length > 0 ? (
                  <ul className="space-y-2 text-xs sm:text-sm text-ink-700">
                    {summary.priority_risks.map((r, i) => (
                      <li
                        key={i}
                        className="pb-2 border-b border-ink-100 last:border-0 last:pb-0 leading-relaxed"
                      >
                        {r}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-ink-400">No urgent concerns flagged across visits.</p>
                )}
              </div>

              <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 sm:p-5 shadow-subtle space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Upcoming Follow-ups
                  </h2>
                  <span className="text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                    {summary?.upcoming_actions?.length || 0}
                  </span>
                </div>
                {summary?.upcoming_actions?.length > 0 ? (
                  <ul className="space-y-2 text-xs sm:text-sm text-ink-700">
                    {summary.upcoming_actions.map((a, i) => (
                      <li
                        key={i}
                        className="pb-2 border-b border-ink-100 last:border-0 last:pb-0 leading-relaxed"
                      >
                        {a}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-ink-400">No follow-ups queued right now.</p>
                )}
              </div>

              <div className="rounded-2xl border border-ink-200 bg-white p-4 sm:p-5 shadow-subtle space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-600 flex items-center gap-1.5">
                    <ClipboardList className="w-3.5 h-3.5 text-brand-700" />
                    Latest Highlights
                  </h2>
                  <span className="text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-full bg-ink-100 text-ink-700">
                    {summary?.highlights?.length || 0}
                  </span>
                </div>
                {summary?.highlights?.length > 0 ? (
                  <ul className="space-y-2 text-xs sm:text-sm text-ink-700">
                    {summary.highlights.map((h, i) => (
                      <li
                        key={i}
                        className="pb-2 border-b border-ink-100 last:border-0 last:pb-0 leading-relaxed"
                      >
                        {h}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-ink-400">No highlights recorded yet.</p>
                )}
              </div>
            </div>

            {/* All Team Visits Table */}
            <div className="bg-white rounded-2xl border border-ink-200 shadow-card overflow-hidden">
              <div className="px-5 py-4 border-b border-ink-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-ink-900">
                    All Visit Reports ({filteredVisits.length})
                  </h2>
                  {selectedVisitorId && (
                    <button
                      type="button"
                      onClick={() => setSelectedVisitorId('')}
                      className="text-[11px] font-medium text-brand-700 hover:text-brand-800 mt-0.5"
                    >
                      Clear agent filter
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedVisitorId}
                    onChange={(e) => setSelectedVisitorId(e.target.value)}
                    className="h-9 rounded-xl border border-ink-200 bg-white px-3 text-xs font-medium text-ink-700"
                  >
                    <option value="">All field agents</option>
                    {visitors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.visit_count})
                      </option>
                    ))}
                  </select>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search visits..."
                      className="h-9 pl-8 pr-3 rounded-xl border border-ink-200 bg-white text-xs text-ink-900 placeholder:text-ink-400 w-44 sm:w-56"
                    />
                  </div>
                </div>
              </div>

              {filteredVisits.length === 0 ? (
                <div className="p-10 text-center text-sm text-ink-400">
                  {visits.length === 0
                    ? 'No field visits have been logged yet. Ask your field agents to sign in and record a conversation.'
                    : 'No visits match your current filter.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-ink-50 text-ink-500 uppercase tracking-wider">
                      <tr>
                        <th className="px-5 py-3 font-medium">Client</th>
                        <th className="px-4 py-3 font-medium">Agent</th>
                        <th className="px-4 py-3 font-medium">Summary</th>
                        <th className="px-4 py-3 font-medium">Due</th>
                        <th className="px-4 py-3 font-medium">Mood</th>
                        <th className="px-4 py-3 font-medium text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-100">
                      {filteredVisits.map((v) => (
                        <tr key={v.id} className="hover:bg-ink-50/70 transition">
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => v.host_key && setDrawerHostKey(v.host_key)}
                              className="font-semibold text-ink-900 hover:text-brand-700 text-left"
                            >
                              {v.client_name || 'Unnamed Client'}
                            </button>
                            <div className="text-[11px] text-ink-400 mt-0.5">
                              {formatRelativeDate(v.created_at)}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-ink-700">
                            {v.visitor_name || '—'}
                          </td>
                          <td className="px-4 py-3.5 text-ink-600 max-w-xs truncate">
                            {v.summary}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-ink-600 tabular-nums">
                            {v.due_date ? formatDateShort(v.due_date) : '—'}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <SentimentBadge sentiment={v.sentiment} />
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setModalVisit(v)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
                            >
                              Open
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : tab === 'calendar' ? (
          <ActivityCalendar
            visits={visits}
            title="Team Visit Calendar"
            subtitle="Track daily visit volume and every upcoming or overdue follow-up across your field team."
            showAgentFilter
            agents={visitors}
            selectedAgentId={selectedVisitorId}
            onAgentChange={(id) => setSelectedVisitorId(id)}
            showVisitorName
            onSelectVisit={(visit) => setModalVisit(visit)}
            onOpenClient={(key) => setDrawerHostKey(key)}
          />
        ) : tab === 'team' ? (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-ink-900">Field Team</h1>
              <p className="text-sm text-ink-500 mt-0.5">
                Track activity across every field agent and jump straight into their reports.
              </p>
            </div>

            {visitors.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-ink-300 bg-white p-10 text-center space-y-2">
                <p className="text-sm font-semibold text-ink-900">No field agents have signed up yet</p>
                <p className="text-xs text-ink-500">
                  Once agents create a Field Agent account, they will appear here with their live visit counts.
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {visitors.map((member) => (
                  <div
                    key={member.id}
                    className="rounded-2xl border border-ink-200 bg-white p-5 shadow-subtle flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-full bg-brand-100 text-brand-800 font-bold text-xs flex items-center justify-center shrink-0">
                        {getInitials(member.name)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-ink-900 truncate">
                          {member.name}
                        </h3>
                        <p className="text-xs text-ink-500 truncate">{member.email}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-ink-100 text-xs">
                      <div>
                        <p className="text-ink-400">Visits logged</p>
                        <p className="font-bold text-ink-900 text-base tabular-nums">
                          {member.visit_count ?? 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-ink-400">Last visit</p>
                        <p className="font-medium text-ink-700 mt-1">
                          {member.last_visit_at ? formatRelativeDate(member.last_visit_at) : 'None yet'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVisitorId(member.id);
                        setTab('overview');
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-ink-100 hover:bg-ink-200 text-xs font-medium text-ink-800 transition"
                    >
                      View agent reports
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-ink-900">Client Directory</h1>
                <p className="text-sm text-ink-500 mt-0.5">
                  Every shop, clinic, and site covered by your team — newest visits first.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search clients..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-ink-200 bg-white text-sm text-ink-900 placeholder:text-ink-400"
                />
              </div>
            </div>

            {filteredHosts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-ink-300 bg-white p-10 text-center text-sm text-ink-500">
                {hosts.length === 0
                  ? 'No clients recorded yet.'
                  : 'No clients match your search.'}
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredHosts.map((host) => (
                  <button
                    key={host.host_key}
                    type="button"
                    onClick={() => setDrawerHostKey(host.host_key)}
                    className="text-left bg-white rounded-2xl border border-ink-200 hover:border-brand-400 shadow-subtle p-5 transition space-y-3 group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-ink-900 truncate group-hover:text-brand-800">
                          {host.host_name}
                        </h3>
                        <p className="text-xs text-ink-500 mt-0.5">
                          {host.visit_count} {host.visit_count === 1 ? 'visit' : 'visits'} ·{' '}
                          {formatRelativeDate(host.last_visited)}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-ink-300 group-hover:text-brand-700 transition shrink-0 mt-0.5" />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <RoleBadge role={host.role} />
                      <SentimentBadge sentiment={host.latest_sentiment} />
                      <TrendBadge trend={host.sentiment_trend} />
                    </div>

                    {host.visitors?.length > 0 && (
                      <p className="text-[11px] text-ink-500 truncate">
                        Agents: {host.visitors.join(', ')}
                      </p>
                    )}

                    <div className="flex items-center gap-3 text-[11px] font-medium pt-1">
                      <span className="text-emerald-700">
                        {host.open_promises?.length || 0} promises
                      </span>
                      <span className="text-rose-700">
                        {host.active_risks?.length || 0} concerns
                      </span>
                      {host.missing_info_count > 0 && (
                        <span className="text-amber-700">
                          {host.missing_info_count} to verify
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Client Detail Window (with timeline & personalized calendar) */}
      <ClientDetailWindow
        hostKey={drawerHostKey}
        perspective="manager"
        onClose={() => setDrawerHostKey(null)}
        onSelectVisit={(visit) => setModalVisit(visit)}
      />

      {/* Full Visit Report Modal */}
      {modalVisit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-950/50 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalVisit(null);
          }}
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#F8F9FB] border border-ink-200 shadow-elevated p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                Visit Report Details
              </p>
              <button
                type="button"
                onClick={() => setModalVisit(null)}
                className="p-1.5 rounded-lg text-ink-500 hover:text-ink-900 hover:bg-ink-200/70 transition"
                aria-label="Close report"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <VisitReportView
              visit={modalVisit}
              showVisitorName
              onDelete={handleDeleteVisit}
              onVisitUpdated={(updated) => {
                setModalVisit(updated);
                setVisits((prev) =>
                  prev.map((v) => (v.id === updated.id ? updated : v))
                );
              }}
              onOpenHost={(key) => {
                setModalVisit(null);
                setDrawerHostKey(key);
              }}
            />
          </div>
        </div>
      )}
      {/* Thumb-friendly Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-ink-200 shadow-elevated"
      >
        <div className="grid grid-cols-4 h-16 max-w-lg mx-auto px-1.5">
          {[
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'calendar', label: 'Calendar', icon: CalendarDays },
            { id: 'team', label: 'Team', icon: Users },
            { id: 'clients', label: 'Clients', icon: Store },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setSearch('');
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl my-1 transition ${
                  active ? 'text-brand-700 bg-brand-50/70' : 'text-ink-500 active:bg-ink-100'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className={`text-[11px] leading-none ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
