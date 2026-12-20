import React, { useState } from 'react';
import {
  ArrowRight,
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileAudio,
  Layers,
  MessageCircle,
  Mic,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import BrandMark from './BrandMark.jsx';

const REAL_CASES = [
  {
    id: 'visit_e76bc6b0',
    tag: 'Case 01 · Two-Speaker Call',
    title: 'Kothari Textiles',
    subtitle: 'Bhiwandi warehouse fire follow-up & stock verification',
    role: 'FMCG',
    mode: 'Diarized Audio',
    loggedAt: 'Logged live · Dec 20, 2026',
    sentiment: 'negative',
    dueDate: '2026-12-24',
    summary:
      'Minor fire in back godown damaged ~30% of packaging material (rough estimate: ₹3 lakh+; exact figure pending stock-taking). Fire brigade promised final report by Thursday, 24 Dec 2026. Smoke-damaged CCTV/DVR may complicate cause verification; forensic vendor contacted for recovery.',
    promises: ['Fire brigade to provide the final fire report by Thursday, 24 December 2026'],
    visitorPromises: ['Assist with report preparation and review if needed'],
    hostPromises: [],
    risks: [
      '~30% packaging material damaged by fire (approx. ₹3 lakh INR)',
      'CCTV/DVR damaged by smoke — cause-verification risk',
      'Host highly stressed and losing sleep over the incident',
      'Host suspects potential tampering by the CCTV technicians',
    ],
    nextAction: 'Wait for the fire brigade report and coordinate with the forensic vendor',
    whatsapp:
      'Hi Kothari ji, hope you are taking care. Hum fire brigade report (jo ki 24 Dec tak aane ki ummeed hai) aur forensic recovery par nazar banaye hue hain. Tension mat lijiye, hum jald hi isse sort out kar lenge.',
    noiseNote: 'Filtered out casual small talk (family check-in, son’s engineering prep) automatically.',
    segments: [
      { kind: 'signal', text: '“Hey wo jo Kothari textile wale hai us fire ki kya update de rahe?”' },
      { kind: 'signal', text: '“So just visited Kothari Textiles warehouse in Bhiwandi. Back godown mein minor fire hui thi to I think approximately 30% packaging material jal gaya hai.”' },
      { kind: 'signal', text: '“Exact figures to abhi stock check ke baad hi pata chalega. Kothari ji keh rahe the ki roughly 3 lakh se jyada ka ho sakta hai. Fire brigade report abhi aayi nahi hai — promise kiya hai Thursday 24 December tak forward kar denge.”' },
      { kind: 'signal', text: '“Main concern ye hai ki CCTV DVR smoke me damage ho gaye hain. Cause verification me issue aa sakta hai. Kal forensic vendor ka call aaya tha recovery ke liye.”' },
      { kind: 'noise', text: '“Achha, chalo theek hai... aur batao aap, aapka kaisa chal raha hai? Aapke gharwale kaise hain sare?”' },
      { kind: 'signal', text: '“Ye issue ke kaaran main bahut mentally stressed hoon, raat din bhar so nahi pa raha hoon... jaldi se koi fix karo yaar.”' },
      { kind: 'signal', text: '“Dekh lo wahan jo CCTV wale do bande the, unpe mere ko bahut doubt ho raha hai, unpe dhyan dena, wo kuch chhedkhani kar sakte hain.”' },
      { kind: 'noise', text: '“...aur vaise batao aapka beta kya kar raha hai abhi? Wo to engineering ki preparation kar raha tha na?” — “Haan sahi chal raha hai, do-teen din se baat nahi kar pa raha hoon.”' },
    ],
  },
  {
    id: 'visit_1d20ac27',
    tag: 'Case 02 · Short Field Debrief',
    title: 'Gupta General Mart',
    subtitle: 'Damaged delivery complaint & competitor churn risk',
    role: 'FMCG',
    mode: 'Diarized Audio',
    loggedAt: 'Logged live · Dec 20, 2026',
    sentiment: 'negative',
    dueDate: '2026-12-21',
    summary:
      'Client is upset because 6 boxes of biscuits arrived damaged in the previous delivery and the credit note is still pending. Host threatened to switch to a competitor brand next month if delayed. Rep promised replacement dispatch + ₹4,500 credit note by Monday, 21 Dec 2026. No new order placed.',
    promises: [
      'Dispatch 6 boxes replacement by Monday, 2026-12-21',
      'Raise credit note of ₹4,500 by Monday, 2026-12-21',
    ],
    visitorPromises: [
      'Dispatch 6 boxes replacement by Monday, 2026-12-21',
      'Raise credit note of ₹4,500 by Monday, 2026-12-21',
      'Escalate to warehouse team for urgent replacement confirmation',
    ],
    hostPromises: [],
    risks: [
      '6 boxes of biscuits arrived damaged in previous delivery',
      'Pending credit note not received yet',
      'Threat to shift to competitor brand if replacement is delayed',
    ],
    nextAction: 'Dispatch 6 boxes replacement and raise credit note of ₹4,500 via warehouse team',
    whatsapp:
      'Namaste Gupta ji, aapke 6 boxes biscuit ke replacement aur Rs. 4500 ka credit note 21 December 2026 tak confirm dispatch ho jayega. Inconvenience ke liye khed hai.',
    noiseNote: 'Captured exact rupee figure (₹4,500), box count (6), deadline (Mon, Dec 21), and churn risk in one pass.',
    segments: [
      { kind: 'signal', text: '“Yaar Gupta General Mart pe kaafi garam mahol chal raha hai aaj.”' },
      { kind: 'signal', text: '“Pichli delivery ke 6 boxes biscuit ke toot foot gaye the aur abhi tak credit note nahi mila hai.”' },
      { kind: 'signal', text: '“Gupta ji seedhe bol rahe hain agar replacement nahi hui toh next month wo competitor brand shift kar denge.”' },
      { kind: 'signal', text: '“Aur maine unko promise kiya tha Monday 21 December tak 6 boxes ka replacement dispatch aur 4500 rupaye ka credit note raise karwa dunga.”' },
      { kind: 'signal', text: '“Koi naya order nahi diya unhone aaj. Urgent basis pe warehouse team ko escalate karke replacement confirm karna padega hame.”' },
    ],
  },
];

export default function DemoShowcase() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [showNoiseHighlight, setShowNoiseHighlight] = useState(true);
  const [copied, setCopied] = useState(false);

  const active = REAL_CASES[activeIdx];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(active.whatsapp);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors on restricted browsers
    }
  };

  return (
    <div className="min-h-screen bg-ink-50 text-ink-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-ink-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="/" className="flex items-center gap-2.5">
            <BrandMark size="md" />
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-ink-900 tracking-tight">FieldNote AI</span>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200">
                  Live Demo
                </span>
              </div>
              <p className="text-[11px] text-ink-500 hidden sm:block">Real Production Outputs · Zero Mock Data</p>
            </div>
          </a>

          <div className="flex items-center gap-2.5">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-lg bg-ink-900 text-white hover:bg-ink-800 transition shadow-subtle"
            >
              Try Live App
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-8">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-brand-700 bg-brand-50 border border-brand-200 px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
            Pulled straight from our live Cloudflare D1 database
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-ink-950 leading-[1.1]">
            From messy Hinglish field calls to verified manager intelligence.
          </h1>
          <p className="text-base sm:text-lg text-ink-600 leading-relaxed">
            No fabricated samples. Below are <strong className="text-ink-900 font-semibold">2 real Hinglish voice recordings</strong> processed by FieldNote AI today — showing exactly how it filters small talk, separates promises, flags risk, and drafts follow-ups automatically.
          </p>
        </div>

        {/* Case Switcher */}
        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          {REAL_CASES.map((item, idx) => {
            const isSelected = idx === activeIdx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveIdx(idx);
                  setCopied(false);
                }}
                className={`text-left rounded-xl border px-4 py-3.5 transition flex-1 ${
                  isSelected
                    ? 'bg-white border-brand-600 shadow-card ring-1 ring-brand-600/20'
                    : 'bg-ink-100/70 border-ink-200 hover:bg-white hover:border-ink-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11px] font-semibold uppercase tracking-wider ${isSelected ? 'text-brand-700' : 'text-ink-500'}`}>
                    {item.tag}
                  </span>
                  <span className="text-[10px] font-mono text-ink-400">{item.id}</span>
                </div>
                <p className="text-base font-semibold text-ink-900 mt-1">{item.title}</p>
                <p className="text-xs text-ink-500 mt-0.5">{item.subtitle}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split Showcase */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14">
        <div key={active.id} className="grid lg:grid-cols-12 gap-5 items-start animate-fade-up">
          {/* LEFT: Raw Hinglish Input */}
          <div className="lg:col-span-5 bg-white border border-ink-200 rounded-2xl shadow-card overflow-hidden">
            <div className="px-5 py-4 border-b border-ink-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileAudio className="w-4 h-4 text-ink-500" />
                <div>
                  <h2 className="text-sm font-semibold text-ink-900">Raw Hinglish Audio Transcript</h2>
                  <p className="text-[11px] text-ink-500">{active.mode} · {active.loggedAt}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNoiseHighlight((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-md border border-ink-200 text-ink-600 hover:bg-ink-50 transition shrink-0"
              >
                {showNoiseHighlight ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                {showNoiseHighlight ? 'Raw view' : 'Show filter'}
              </button>
            </div>

            <div className="p-5 space-y-3">
              {active.segments.map((seg, i) => {
                const isNoise = seg.kind === 'noise' && showNoiseHighlight;
                return (
                  <div
                    key={i}
                    className={`rounded-lg px-3 py-2.5 text-[13px] leading-relaxed border transition ${
                      isNoise
                        ? 'bg-ink-50 border-dashed border-ink-200 text-ink-400 line-through decoration-ink-300'
                        : 'bg-white border-ink-100 text-ink-700'
                    }`}
                  >
                    {seg.kind === 'noise' && showNoiseHighlight && (
                      <span className="inline-block mr-1.5 text-[10px] font-semibold uppercase tracking-wide no-underline px-1.5 py-0.5 rounded bg-ink-200/70 text-ink-600">
                        Filtered noise
                      </span>
                    )}
                    {seg.text}
                  </div>
                );
              })}
              <p className="pt-2 text-[11px] text-ink-500 border-t border-ink-100 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                {active.noiseNote}
              </p>
            </div>
          </div>

          {/* RIGHT: Structured Verified Output */}
          <div className="lg:col-span-7 bg-white border border-ink-200 rounded-2xl shadow-elevated overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-ink-100 flex flex-wrap items-start justify-between gap-3 bg-ink-50/50">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded bg-ink-900 text-white">
                    {active.role}
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                    Sentiment: {active.sentiment}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-ink-950 mt-1.5">{active.title}</h2>
                <p className="text-xs text-ink-500">{active.subtitle}</p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-ink-200 text-ink-800 shadow-subtle tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-brand-600" />
                Due {active.dueDate}
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Executive Summary */}
              <div className="rounded-xl bg-brand-50/70 border border-brand-200/80 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-800 mb-1.5">
                  Manager-Ready Summary
                </p>
                <p className="text-sm text-ink-800 leading-relaxed">{active.summary}</p>
              </div>

              {/* Promises + Risks */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-ink-200/80 p-4 space-y-2.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-600 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-brand-600" />
                    Commitments Tracked
                  </h3>
                  <ul className="space-y-2 text-[13px] text-ink-800">
                    {active.promises.map((p, i) => (
                      <li key={`p-${i}`} className="flex gap-2">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-brand-600 shrink-0" />
                        <span>{p}</span>
                      </li>
                    ))}
                    {active.visitorPromises.map((p, i) => (
                      <li key={`vp-${i}`} className="flex gap-2 text-ink-600">
                        <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-ink-100 text-ink-600 h-fit shrink-0">
                          Rep
                        </span>
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-rose-200/80 bg-rose-50/30 p-4 space-y-2.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Risks & Alerts Flagged
                  </h3>
                  <ul className="space-y-2 text-[13px] text-ink-800">
                    {active.risks.map((r, i) => (
                      <li key={i} className="flex gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Next Action */}
              <div className="rounded-xl border border-ink-200 bg-ink-50/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-500">Next Action</p>
                  <p className="text-sm font-medium text-ink-900 mt-0.5">{active.nextAction}</p>
                </div>
              </div>

              {/* Auto-Drafted WhatsApp Follow-Up */}
              <div className="rounded-xl border border-ink-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-600 flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                    Auto-Drafted WhatsApp Follow-Up (Hinglish)
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-md border border-ink-200 text-ink-700 hover:bg-ink-50 transition"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(active.whatsapp)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-emerald-600 text-white hover:bg-emerald-700 transition"
                    >
                      Send
                    </a>
                  </div>
                </div>
                <p className="text-[13px] text-ink-700 leading-relaxed bg-emerald-50/50 border border-emerald-200/70 rounded-lg p-3">
                  {active.whatsapp}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Sided Value Section */}
      <section className="border-t border-ink-200 bg-white py-12 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink-950">
              Built for both sides of the field
            </h2>
            <p className="text-sm sm:text-base text-ink-600 mt-2">
              Real role-based auth separates what the rep needs between shop visits from what the manager needs at 6 PM.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-ink-200 p-6 space-y-4">
              <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 border border-brand-200 flex items-center justify-center">
                <Mic className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-ink-950">Field Visitor Platform</h3>
                <p className="text-sm text-ink-600 mt-1">
                  Zero boring forms. Talk normally — from a 15-second debrief to an 8-minute Visitor ↔ Host meeting — and tap stop.
                </p>
              </div>
              <ul className="space-y-2 text-sm text-ink-700">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" /> Instant structured report & WhatsApp follow-up</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" /> Grouped “My Visited Hosts” directory</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" /> “Before You Walk In” brief on repeat visits</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-ink-200 p-6 space-y-4">
              <div className="w-10 h-10 rounded-xl bg-ink-900 text-white flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-ink-950">Manager Ops Portal</h3>
                <p className="text-sm text-ink-600 mt-1">
                  Scan 25+ daily field visits in 3 minutes without chasing phone calls or listening to hours of audio.
                </p>
              </div>
              <ul className="space-y-2 text-sm text-ink-700">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-ink-900 shrink-0" /> Exception-first queue: risks, churn & missing info</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-ink-900 shrink-0" /> Host timelines with sentiment trends across visits</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-ink-900 shrink-0" /> Visitor-level filtering & permanent D1 history</li>
              </ul>
            </div>
          </div>

          {/* Live Stack Credibility Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            {[
              { icon: Layers, label: 'Storage', value: 'Cloudflare D1 (SQL)' },
              { icon: UserCheck, label: 'Auth', value: 'PBKDF2 + JWT RBAC' },
              { icon: FileAudio, label: 'Audio', value: '15s – 8 min Hinglish' },
              { icon: Sparkles, label: 'AI Failover', value: 'Groq 5-Key + Gemini' },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-ink-200 bg-ink-50/70 px-4 py-3">
                <stat.icon className="w-4 h-4 text-ink-500 mb-1.5" />
                <p className="text-[11px] font-medium uppercase tracking-wider text-ink-500">{stat.label}</p>
                <p className="text-sm font-semibold text-ink-900 mt-0.5">{stat.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="rounded-2xl bg-ink-950 text-white p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-elevated">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Test it with your own Hinglish voice note.
            </h2>
            <p className="text-sm sm:text-base text-ink-300">
              Create a free Visitor or Manager account in 10 seconds and see what FieldNote AI pulls from a real conversation. Zero mock data.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <a
              href="/"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand-500 text-ink-950 font-semibold text-sm hover:bg-brand-200 transition"
            >
              Launch FieldNote AI
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
