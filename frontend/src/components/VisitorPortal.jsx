import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Mic,
  Store,
  CalendarDays,
  LogOut,
  Search,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Loader2,
  Sparkles,
} from 'lucide-react';
import BrandMark from './BrandMark.jsx';
import RecorderPanel from './RecorderPanel.jsx';
import VisitReportView from './VisitReportView.jsx';
import ClientDetailWindow from './ClientDetailWindow.jsx';
import ActivityCalendar from './ActivityCalendar.jsx';
import VisitConfirmSheet from './VisitConfirmSheet.jsx';
import { RoleBadge, SentimentBadge, TrendBadge } from './StatusBadge.jsx';
import { api } from '../lib/api.js';
import { applyVisitsOverlay } from '../lib/localStore.js';
import {
  formatDateShort,
  formatRelativeDate,
  getInitials,
  isDueSoonOrOverdue,
} from '../lib/format.js';

const HOST_FILTERS = [
  { id: 'all', label: 'All clients' },
  { id: 'promises', label: 'Open promises' },
  { id: 'due', label: 'Follow-up due' },
  { id: 'review', label: 'Needs review' },
];

export default function VisitorPortal({ user, onLogout }) {
  const [tab, setTab] = useState('record'); // record | hosts | calendar
  const [hosts, setHosts] = useState([]);
  const [visits, setVisits] = useState([]);
  const [activeVisit, setActiveVisit] = useState(null);
  const [loadingData, setLoadingData] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');

  const [hostFilter, setHostFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [drawerHostKey, setDrawerHostKey] = useState(null);
  const [pendingPreview, setPendingPreview] = useState(null);

  const loadWorkspace = useCallback(async () => {
    setLoadingData(true);
    try {
      const [hostsRes, visitsRes] = await Promise.all([api.getHosts(), api.getVisits()]);
      const nextHosts = Array.isArray(hostsRes?.hosts) ? hostsRes.hosts : [];
      const nextVisits = applyVisitsOverlay(Array.isArray(visitsRes?.visits) ? visitsRes.visits : []);
      setHosts(nextHosts);
      setVisits(nextVisits);
      setActiveVisit((prev) => {
        if (prev && nextVisits.some((v) => v.id === prev.id)) return prev;
        return nextVisits[0] || null;
      });
    } catch (err) {
      if (err.status === 401) {
        onLogout();
        return;
      }
      setError(err.message || 'Could not load your visits right now.');
    } finally {
      setLoadingData(false);
    }
  }, [onLogout]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleAnalyze = async ({ audioFile, transcript, roleHint }) => {
    setError('');
    setAnalyzing(true);
    try {
      const res = await api.analyzeVisit({ audioFile, transcript, roleHint, preview: true });
      if (res?.preview && res?.visit) {
        setPendingPreview(res);
        return true;
      }
      // Fallback if preview flag wasn't returned
      setActiveVisit(res);
      setVisits((prev) => [res, ...prev]);
      const hostsRes = await api.getHosts();
      setHosts(Array.isArray(hostsRes?.hosts) ? hostsRes.hosts : []);
      return true;
    } catch (err) {
      if (err.status === 401) {
        onLogout();
        return false;
      }
      setError(err.message || 'Could not create the visit report. Please try again.');
      return false;
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmSaved = async ({ visit: savedVisit }) => {
    setPendingPreview(null);
    if (savedVisit) {
      setActiveVisit(savedVisit);
      setVisits((prev) => [savedVisit, ...prev]);
    }
    try {
      const hostsRes = await api.getHosts();
      setHosts(Array.isArray(hostsRes?.hosts) ? hostsRes.hosts : []);
    } catch {
      // non-blocking
    }
  };

  const handleDeleteVisit = async (id) => {
    setError('');
    try {
      await api.deleteVisit(id);
      const [hostsRes, visitsRes] = await Promise.all([api.getHosts(), api.getVisits()]);
      const nextHosts = Array.isArray(hostsRes?.hosts) ? hostsRes.hosts : [];
      const nextVisits = applyVisitsOverlay(Array.isArray(visitsRes?.visits) ? visitsRes.visits : []);
      setHosts(nextHosts);
      setVisits(nextVisits);
      setActiveVisit(nextVisits[0] || null);
    } catch (err) {
      setError(err.message || 'Could not delete this visit.');
    }
  };

  const filteredHosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hosts.filter((h) => {
      if (q && !(h.host_name || '').toLowerCase().includes(q)) return false;
      if (hostFilter === 'promises') return (h.open_promises?.length || 0) > 0;
      if (hostFilter === 'due') return isDueSoonOrOverdue(h.due_date);
      if (hostFilter === 'review') {
        return (h.missing_info_count || 0) > 0 || (h.active_risks?.length || 0) > 0;
      }
      return true;
    });
  }, [hosts, hostFilter, search]);

  const openPromisesTotal = useMemo(
    () => hosts.reduce((acc, h) => acc + (h.open_promises?.length || 0), 0),
    [hosts]
  );
  const dueSoonTotal = useMemo(
    () => hosts.filter((h) => isDueSoonOrOverdue(h.due_date)).length,
    [hosts]
  );

  const jumpToHosts = (filterId) => {
    setHostFilter(filterId);
    setSearch('');
    setTab('hosts');
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-ink-900">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-ink-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size="md" />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold tracking-tight text-ink-900 leading-tight truncate">
                FieldNote AI
              </p>
              <p className="text-[11px] text-ink-500">Field Agent</p>
            </div>
          </div>

          {/* Desktop Primary Nav */}
          <nav className="hidden md:inline-flex items-center rounded-xl bg-ink-100 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setTab('record')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                tab === 'record'
                  ? 'bg-white text-ink-900 shadow-subtle'
                  : 'text-ink-500 hover:text-ink-800'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Record</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('hosts')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                tab === 'hosts'
                  ? 'bg-white text-ink-900 shadow-subtle'
                  : 'text-ink-500 hover:text-ink-800'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">My Clients</span>
              <span className="sm:hidden">Clients</span>
              {hosts.length > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-ink-100 text-[10px] font-semibold text-ink-600 tabular-nums">
                  {hosts.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                tab === 'calendar'
                  ? 'bg-white text-ink-900 shadow-subtle'
                  : 'text-ink-500 hover:text-ink-800'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Calendar</span>
            </button>
          </nav>

          {/* User + Sign out */}
          <div className="flex items-center gap-2.5">
            <div className="hidden md:flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-800 text-[11px] font-bold flex items-center justify-center">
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

      {/* Main */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:py-8 space-y-5 sm:space-y-6">
        {tab === 'record' ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink-900">
                  Hi {user.name.split(' ')[0]}, ready for your next visit?
                </h1>
                <p className="text-xs sm:text-sm text-ink-500 mt-0.5">
                  Record right after you step out and we will organize everything for you.
                </p>
              </div>
            </div>

            {/* Quick Mobile-Friendly Status Strip */}
            {hosts.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => jumpToHosts('all')}
                  className="text-left rounded-2xl border border-ink-200 bg-white px-3.5 py-3 shadow-subtle hover:border-brand-400 active:scale-[0.99] transition"
                >
                  <p className="text-[11px] font-medium text-ink-500 truncate">Clients</p>
                  <p className="text-xl font-bold text-ink-900 tabular-nums mt-0.5">{hosts.length}</p>
                </button>
                <button
                  type="button"
                  onClick={() => jumpToHosts('promises')}
                  className="text-left rounded-2xl border border-ink-200 bg-white px-3.5 py-3 shadow-subtle hover:border-emerald-400 active:scale-[0.99] transition"
                >
                  <p className="text-[11px] font-medium text-ink-500 truncate">Promises</p>
                  <p className="text-xl font-bold text-emerald-700 tabular-nums mt-0.5">
                    {openPromisesTotal}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => jumpToHosts('due')}
                  className="text-left rounded-2xl border border-ink-200 bg-white px-3.5 py-3 shadow-subtle hover:border-amber-400 active:scale-[0.99] transition"
                >
                  <p className="text-[11px] font-medium text-ink-500 truncate">Due Soon</p>
                  <p className="text-xl font-bold text-amber-700 tabular-nums mt-0.5">
                    {dueSoonTotal}
                  </p>
                </button>
              </div>
            )}

            <RecorderPanel onAnalyze={handleAnalyze} loading={analyzing} error={error} />

            {loadingData ? (
              <div className="py-12 flex items-center justify-center gap-2 text-xs text-ink-400">
                <Loader2 className="w-4 h-4 animate-spin text-brand-600" />
                Loading your latest visits...
              </div>
            ) : activeVisit ? (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                    Latest Visit Report
                  </h2>
                  {hosts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTab('hosts')}
                      className="text-xs font-semibold text-brand-700 hover:text-brand-800"
                    >
                      View all {hosts.length} {hosts.length === 1 ? 'client' : 'clients'} →
                    </button>
                  )}
                </div>
                <VisitReportView
                  visit={activeVisit}
                  onOpenHost={(key) => setDrawerHostKey(key)}
                  onDelete={handleDeleteVisit}
                  onVisitUpdated={(updated) => {
                    setActiveVisit(updated);
                    setVisits((prev) =>
                      prev.map((v) => (v.id === updated.id ? updated : v))
                    );
                  }}
                />
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-ink-300 bg-white/70 p-8 sm:p-10 text-center space-y-2.5">
                <div className="w-11 h-11 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold text-ink-900">
                  No visits logged yet
                </h3>
                <p className="text-sm text-ink-500 max-w-md mx-auto">
                  Tap the microphone above or upload a voice note from your first shop, clinic, or
                  site visit. Your structured report and WhatsApp follow-up will appear right here.
                </p>
              </div>
            )}
          </>
        ) : tab === 'calendar' ? (
          loadingData ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs text-ink-400">
              <Loader2 className="w-4 h-4 animate-spin text-brand-600" />
              Loading your calendar...
            </div>
          ) : (
            <ActivityCalendar
              visits={visits}
              title="My Visit Calendar"
              subtitle="Track how many visits you completed each day and never miss a promised follow-up."
              onSelectVisit={(visit) => {
                setActiveVisit(visit);
                setTab('record');
              }}
              onOpenClient={(key) => setDrawerHostKey(key)}
            />
          )
        ) : (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-ink-900">My Clients</h1>
                <p className="text-sm text-ink-500 mt-0.5">
                  Grouped by client so you can review past promises before you walk in.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search clients..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-ink-200 bg-white text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-600 transition"
                />
              </div>
            </div>

            {/* Filter pills — horizontal scroll on mobile */}
            <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
              {HOST_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHostFilter(f.id)}
                  className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-medium border transition ${
                    hostFilter === f.id
                      ? 'bg-ink-900 text-white border-ink-900'
                      : 'bg-white text-ink-600 border-ink-200 hover:border-ink-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {loadingData ? (
              <div className="py-16 flex items-center justify-center gap-2 text-xs text-ink-400">
                <Loader2 className="w-4 h-4 animate-spin text-brand-600" />
                Loading your clients...
              </div>
            ) : hosts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-ink-300 bg-white p-10 text-center space-y-3">
                <div className="w-11 h-11 rounded-xl bg-ink-100 text-ink-500 flex items-center justify-center mx-auto">
                  <Store className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold text-ink-900">Your client list is empty</h3>
                <p className="text-sm text-ink-500 max-w-md mx-auto">
                  Once you log a visit, FieldNote automatically groups every conversation by client
                  and remembers open promises for next time.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('record')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-ink-900 hover:bg-ink-800 text-white text-xs font-medium transition"
                >
                  <Mic className="w-3.5 h-3.5" />
                  Record your first visit
                </button>
              </div>
            ) : filteredHosts.length === 0 ? (
              <div className="rounded-2xl border border-ink-200 bg-white p-10 text-center space-y-1">
                <p className="text-sm font-medium text-ink-700">No clients match this filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    setHostFilter('all');
                    setSearch('');
                  }}
                  className="text-xs font-semibold text-brand-700 hover:text-brand-800"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {filteredHosts.map((host) => (
                  <button
                    key={host.host_key}
                    type="button"
                    onClick={() => setDrawerHostKey(host.host_key)}
                    className="text-left bg-white rounded-2xl border border-ink-200 hover:border-brand-400 shadow-subtle hover:shadow-card p-5 transition space-y-3 group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-ink-900 truncate group-hover:text-brand-800 transition">
                          {host.host_name}
                        </h3>
                        <p className="text-xs text-ink-500 mt-0.5">
                          {host.visit_count} {host.visit_count === 1 ? 'visit' : 'visits'} · Last
                          seen {formatRelativeDate(host.last_visited)}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-ink-300 group-hover:text-brand-700 group-hover:translate-x-0.5 transition shrink-0 mt-1" />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <RoleBadge role={host.role} />
                      <SentimentBadge sentiment={host.latest_sentiment} />
                      <TrendBadge trend={host.sentiment_trend} />
                    </div>

                    {host.next_action && (
                      <p className="text-xs text-ink-700 line-clamp-2 bg-ink-50 rounded-lg px-3 py-2">
                        <span className="font-semibold text-ink-800">Next: </span>
                        {host.next_action}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-medium">
                      {host.open_promises?.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {host.open_promises.length} open{' '}
                          {host.open_promises.length === 1 ? 'promise' : 'promises'}
                        </span>
                      )}
                      {host.due_date && (
                        <span className="inline-flex items-center gap-1 text-ink-600">
                          <Calendar className="w-3.5 h-3.5 text-brand-700" />
                          Due {formatDateShort(host.due_date)}
                        </span>
                      )}
                      {(host.active_risks?.length > 0 || host.missing_info_count > 0) && (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Needs review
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

      <ClientDetailWindow
        hostKey={drawerHostKey}
        perspective="visitor"
        onClose={() => setDrawerHostKey(null)}
        onSelectVisit={(visit) => {
          setActiveVisit(visit);
          setTab('record');
        }}
      />

      <VisitConfirmSheet
        preview={pendingPreview}
        onCancel={() => setPendingPreview(null)}
        onConfirmed={handleConfirmSaved}
      />

      {/* Thumb-friendly Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-ink-200 shadow-elevated"
      >
        <div className="grid grid-cols-3 h-16 max-w-md mx-auto px-2">
          {[
            { id: 'record', label: 'Record', icon: Mic },
            { id: 'hosts', label: 'Clients', icon: Store, badge: hosts.length },
            { id: 'calendar', label: 'Calendar', icon: CalendarDays },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-xl my-1 transition ${
                  active ? 'text-brand-700 bg-brand-50/70' : 'text-ink-500 active:bg-ink-100'
                }`}
              >
                <span className="relative">
                  <Icon className="w-5 h-5" />
                  {item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-ink-900 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </span>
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
