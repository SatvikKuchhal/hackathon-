import React, { useState } from 'react';
import {
  ArrowRight,
  Mic,
  FileCheck2,
  History,
  MessageCircle,
  UserCheck,
  Building2,
  Check,
  AlertTriangle,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import BrandMark from './BrandMark.jsx';
import AuthModal from './AuthModal.jsx';

export default function LandingPage({ onAuthSuccess }) {
  const [authModal, setAuthModal] = useState({
    open: false,
    mode: 'login',
    role: 'visitor',
  });

  const openAuth = (mode, role = 'visitor') => {
    setAuthModal({ open: true, mode, role });
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-ink-900">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-ink-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandMark size="md" />
            <span className="text-[15px] font-semibold tracking-tight text-ink-900">
              FieldNote AI
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-ink-600">
            <a href="#how-it-works" className="hover:text-ink-900 transition">
              How it works
            </a>
            <a href="#portals" className="hover:text-ink-900 transition">
              Field & Manager portals
            </a>
            <a href="#industries" className="hover:text-ink-900 transition">
              Industries
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openAuth('login', 'visitor')}
              className="px-3.5 py-2 rounded-lg text-[13px] font-medium text-ink-700 hover:text-ink-900 hover:bg-ink-100 transition"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => openAuth('register', 'visitor')}
              className="px-3.5 py-2 rounded-lg text-[13px] font-medium bg-ink-900 hover:bg-ink-800 text-white transition shadow-subtle"
            >
              Get started
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-ink-200/70 bg-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,rgba(15,118,110,0.08),transparent)]"
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-200/80 text-[12px] font-medium text-brand-800">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-600" />
                Built for Hindi + English field teams
              </div>

              <h1 className="text-4xl sm:text-[46px] font-bold tracking-[-0.03em] leading-[1.08] text-ink-900">
                Every field visit,
                <br />
                turned into a clear report.
              </h1>

              <p className="text-[16px] sm:text-[17px] leading-relaxed text-ink-600 max-w-xl">
                Record any 15-second to 8-minute Hinglish conversation at a shop, clinic, or site.
                FieldNote separates who said what, lists every promise, remembers past visits, and
                gives managers a clean daily briefing — with zero manual typing.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openAuth('register', 'visitor')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-ink-900 hover:bg-ink-800 text-white text-sm font-medium transition shadow-subtle"
                >
                  Open Field Agent Portal
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openAuth('register', 'manager')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-ink-50 text-ink-800 border border-ink-200 text-sm font-medium transition shadow-subtle"
                >
                  Open Manager Portal
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-ink-500">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-brand-700" />
                  15 sec to 8 min audio
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5 text-brand-700" />
                  One-tap WhatsApp follow-up
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-brand-700" />
                  Flags missing info honestly
                </span>
              </div>
            </div>

            {/* Right Visual Workflow Preview (illustrative layout card, clearly labeled) */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-ink-200 bg-ink-50/70 p-2 shadow-card">
                <div className="rounded-xl border border-ink-200 bg-white overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-ink-100 bg-ink-50/50">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-brand-600" />
                      <span className="text-xs font-semibold text-ink-800">
                        How a visit turns into action
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-ink-400">Preview</span>
                  </div>

                  <div className="p-5 space-y-4">
                    {/* Audio strip */}
                    <div className="flex items-center gap-3 rounded-xl border border-ink-200 bg-ink-50/60 px-3.5 py-3">
                      <div className="w-9 h-9 rounded-full bg-ink-900 text-white flex items-center justify-center shrink-0">
                        <Mic className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between text-[11px] font-medium text-ink-600 mb-1.5">
                          <span>Hinglish conversation recorded</span>
                          <span className="tabular-nums text-ink-500">02:18</span>
                        </div>
                        <div className="flex items-end gap-[3px] h-5" aria-hidden="true">
                          {[35, 65, 90, 50, 75, 40, 95, 60, 45, 80, 70, 35, 85, 55, 40, 75, 60, 90, 50, 65, 45, 80, 55, 40].map(
                            (h, i) => (
                              <span
                                key={i}
                                className="flex-1 rounded-full bg-brand-600/75"
                                style={{ height: `${h}%` }}
                              />
                            )
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Extracted outcomes */}
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-ink-100 bg-ink-50/40 p-3.5 space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                          Promises tracked
                        </p>
                        <div className="space-y-1.5 text-xs text-ink-700">
                          <div className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                            <span>Client commitments separated clearly</span>
                          </div>
                          <div className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-brand-700 mt-0.5 shrink-0" />
                            <span>Your own follow-up tasks captured</span>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5 space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                          Honest checks
                        </p>
                        <div className="flex items-start gap-2 text-xs text-amber-900">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
                          <span>Flags missing amounts, dates, or documents instead of guessing.</span>
                        </div>
                      </div>
                    </div>

                    {/* Returning host strip */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-brand-200/80 bg-brand-50/60 px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5 text-xs text-brand-900">
                        <History className="w-4 h-4 text-brand-700 shrink-0" />
                        <span className="font-medium">
                          Remembered automatically on your next visit
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-brand-700 whitespace-nowrap">
                        Host Timeline
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700 mb-2">
            How it works
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-ink-900">
            Zero paperwork between visits.
          </h2>
          <p className="text-[15px] text-ink-600 mt-2.5">
            Speak naturally in mixed Hindi and English. FieldNote handles the note-taking,
            memory, and follow-up.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              step: '01',
              icon: Mic,
              title: 'Record or upload audio',
              desc: 'Capture the real conversation right after leaving a shop, clinic, or site — from 15 seconds up to 8 minutes.',
            },
            {
              step: '02',
              icon: FileCheck2,
              title: 'Get a clean visit report',
              desc: 'See who promised what, orders noted, objections raised, next due date, and anything missing that needs a quick check.',
            },
            {
              step: '03',
              icon: History,
              title: 'Walk in prepared next time',
              desc: 'Every visit automatically builds a timeline per client so agents see open promises and managers spot issues early.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-ink-200 bg-white p-6 shadow-subtle"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="w-10 h-10 rounded-xl bg-ink-100 text-ink-800 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-ink-400">
                    {item.step}
                  </span>
                </div>
                <h3 className="text-[16px] font-semibold text-ink-900">{item.title}</h3>
                <p className="text-sm text-ink-600 mt-2 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Two Portals Split */}
      <section id="portals" className="border-y border-ink-200/80 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700 mb-2">
              Two purpose-built workspaces
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-ink-900">
              One app for the field. One view for leadership.
            </h2>
            <p className="text-[15px] text-ink-600 mt-2.5">
              Sign in with your role and FieldNote takes you straight to the workspace designed
              for your day.
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Field Agent Card */}
            <div className="flex flex-col justify-between rounded-2xl border border-ink-200 bg-[#F8F9FB] p-7 sm:p-8">
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-ink-200 text-xs font-semibold text-ink-800">
                  <UserCheck className="w-3.5 h-3.5 text-brand-700" />
                  Field Agent Portal
                </div>

                <div>
                  <h3 className="text-2xl font-bold tracking-tight text-ink-900">
                    Built for speed between visits
                  </h3>
                  <p className="text-sm text-ink-600 mt-2 leading-relaxed">
                    Designed for mobile and laptop use right outside a store, clinic, or repair
                    workshop.
                  </p>
                </div>

                <ul className="space-y-2.5 text-sm text-ink-700">
                  {[
                    'Live voice recording with pause, resume & audio upload',
                    'Separate speaker view showing Agent vs. Client turns',
                    'Ready-to-send WhatsApp follow-up in Hinglish or English',
                    '“Before You Walk In” brief for every returning client',
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-brand-700 mt-0.5 shrink-0" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-8">
                <button
                  type="button"
                  onClick={() => openAuth('register', 'visitor')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ink-900 hover:bg-ink-800 text-white text-sm font-medium transition"
                >
                  Create Agent Account
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openAuth('login', 'visitor')}
                  className="px-4 py-2.5 rounded-xl bg-white hover:bg-ink-100 border border-ink-200 text-ink-800 text-sm font-medium transition"
                >
                  Sign in
                </button>
              </div>
            </div>

            {/* Manager Card */}
            <div className="flex flex-col justify-between rounded-2xl border border-ink-800 bg-ink-900 text-white p-7 sm:p-8">
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-brand-200">
                  <Building2 className="w-3.5 h-3.5 text-brand-200" />
                  Manager Portal
                </div>

                <div>
                  <h3 className="text-2xl font-bold tracking-tight text-white">
                    Review 25 visits in 3 minutes
                  </h3>
                  <p className="text-sm text-ink-300 mt-2 leading-relaxed">
                    Skip hours of voice notes. Spot overdue promises, rising objections, and
                    missing details across your entire field team in one view.
                  </p>
                </div>

                <ul className="space-y-2.5 text-sm text-ink-200">
                  {[
                    'Live summary across visits, clients, active agents & open promises',
                    'Priority attention list for risks and missing follow-up details',
                    'Filter every report by individual field agent',
                    'Click any client to open their complete visit history & copy the brief',
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-brand-500 mt-0.5 shrink-0" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-8">
                <button
                  type="button"
                  onClick={() => openAuth('register', 'manager')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-sm font-medium transition"
                >
                  Create Manager Account
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openAuth('login', 'manager')}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-medium transition"
                >
                  Sign in
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Industries */}
      <section id="industries" className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-700 mb-2">
              Made for Indian field teams
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink-900">
              Works across every visit workflow.
            </h2>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              tag: 'Retail & FMCG',
              title: 'Kirana & distributor visits',
              desc: 'Track repeat orders, payment commitments, competitor discount complaints, and delivery follow-ups.',
            },
            {
              tag: 'Pharma',
              title: 'Doctor calls & sample drops',
              desc: 'Log sample packs delivered, doctor feedback, patient trials promised, and nearby stockist shortages.',
            },
            {
              tag: 'Insurance',
              title: 'Claim surveys & inspections',
              desc: 'Record damage estimates, missing documents like FIR or RC copies, and customer follow-up deadlines.',
            },
          ].map((ind) => (
            <div
              key={ind.tag}
              className="rounded-2xl border border-ink-200 bg-white p-6 shadow-subtle"
            >
              <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-brand-700 bg-brand-50 px-2.5 py-1 rounded-md">
                {ind.tag}
              </span>
              <h3 className="text-[16px] font-semibold text-ink-900 mt-4">{ind.title}</h3>
              <p className="text-sm text-ink-600 mt-1.5 leading-relaxed">{ind.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-ink-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <BrandMark size="sm" />
            <span className="text-sm font-semibold text-ink-900">FieldNote AI</span>
            <span className="text-xs text-ink-400">· Clear reports from real field conversations</span>
          </div>
          <div className="flex items-center gap-4 text-xs text-ink-500">
            <button
              type="button"
              onClick={() => openAuth('login', 'visitor')}
              className="hover:text-ink-900 transition"
            >
              Field Agent sign in
            </button>
            <button
              type="button"
              onClick={() => openAuth('login', 'manager')}
              className="hover:text-ink-900 transition"
            >
              Manager sign in
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authModal.open}
        initialMode={authModal.mode}
        initialRole={authModal.role}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
        onSuccess={(result) => {
          setAuthModal((prev) => ({ ...prev, open: false }));
          onAuthSuccess(result);
        }}
      />
    </div>
  );
}
