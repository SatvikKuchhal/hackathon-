import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  Phone,
  Plus,
  User,
  X,
} from 'lucide-react';
import { api } from '../lib/api.js';

const ROLE_CHIPS = ['Owner', 'Manager', 'Accountant', 'Doctor', 'Staff'];

export default function VisitConfirmSheet({
  preview,
  onCancel,
  onConfirmed,
}) {
  const visit = preview?.visit || null;
  const initialMatch = preview?.entity_match || {};

  const [matchState, setMatchState] = useState(initialMatch);
  const [selectedBizId, setSelectedBizId] = useState(
    initialMatch.recommended_business_id || 'NEW'
  );
  const [businessName, setBusinessName] = useState(
    visit?.business_name || visit?.client_name || ''
  );
  const [location, setLocation] = useState(visit?.location_spoken || '');

  const [selectedContactId, setSelectedContactId] = useState(
    initialMatch.recommended_contact_id || 'NEW'
  );
  const [contactName, setContactName] = useState(visit?.contact_name || '');
  const [contactRole, setContactRole] = useState(visit?.contact_role || '');
  const [phone, setPhone] = useState(visit?.phone_spoken || '');

  const [checkingPhone, setCheckingPhone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Keep selected business's contacts in sync when user switches business
  const selectedBusinessObj = (matchState.business_matches || []).find(
    (b) => b.id === selectedBizId
  );
  const availableContacts = selectedBusinessObj?.contacts || [];

  // Re-run smart match when user enters a 10-digit phone number
  useEffect(() => {
    const digits = phone.replace(/\D+/g, '');
    if (digits.length < 10) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setCheckingPhone(true);
      try {
        const res = await api.matchEntity({
          business_name: businessName,
          contact_name: contactName,
          location,
          phone: digits.slice(-10),
        });
        if (cancelled) return;
        setMatchState(res);
        if (selectedBizId === 'NEW' && res.recommended_business_id) {
          setSelectedBizId(res.recommended_business_id);
        }
        if (selectedContactId === 'NEW' && res.recommended_contact_id) {
          setSelectedContactId(res.recommended_contact_id);
        }
      } catch {
        // non-blocking
      } finally {
        if (!cancelled) setCheckingPhone(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone]);

  if (!visit) return null;

  const handleConfirm = async (e) => {
    e.preventDefault();
    setError('');
    const finalBizName =
      selectedBizId !== 'NEW' && selectedBusinessObj
        ? selectedBusinessObj.name
        : businessName.trim();
    if (!finalBizName) {
      setError('Please enter or select a business name.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.confirmVisit({
        visit,
        entity: {
          business_id: selectedBizId !== 'NEW' ? selectedBizId : null,
          business_name: finalBizName,
          location: location.trim() || selectedBusinessObj?.location || null,
          contact_id:
            selectedBizId !== 'NEW' && selectedContactId !== 'NEW'
              ? selectedContactId
              : null,
          contact_name: contactName.trim() || null,
          contact_role: contactRole || null,
          phone: phone.trim() || null,
        },
      });
      onConfirmed(res);
    } catch (err) {
      setError(err.message || 'Could not save visit. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-950/50 backdrop-blur-sm">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-elevated border border-ink-200 max-h-[92vh] overflow-y-auto animate-fade-up">
        {/* Handle bar on mobile */}
        <div className="sm:hidden pt-2.5 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-ink-200" />
        </div>

        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-ink-100 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
              Quick Check · 5 Seconds
            </p>
            <h2 className="text-lg font-bold text-ink-950 mt-0.5">
              Confirm Business & Contact
            </h2>
            <p className="text-xs text-ink-500 mt-0.5 line-clamp-2">{visit.summary}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-ink-400 hover:text-ink-900 hover:bg-ink-100 transition shrink-0"
            aria-label="Cancel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-5 space-y-5">
          {/* Step 1: Business + Location */}
          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-ink-700 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-brand-700" />
              1. Business / Shop
            </label>

            {(matchState.business_matches || []).length > 0 && (
              <div className="space-y-2">
                {matchState.business_matches.map((biz) => {
                  const active = selectedBizId === biz.id;
                  return (
                    <button
                      key={biz.id}
                      type="button"
                      onClick={() => {
                        setSelectedBizId(biz.id);
                        setBusinessName(biz.name);
                        if (biz.location) setLocation(biz.location);
                        setSelectedContactId('NEW');
                      }}
                      className={`w-full text-left rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 transition ${
                        active
                          ? 'bg-brand-50/70 border-brand-600 ring-1 ring-brand-600/20'
                          : 'bg-white border-ink-200 hover:border-ink-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink-900 truncate">{biz.name}</p>
                        <p className="text-[11px] text-ink-500 flex items-center gap-1.5 mt-0.5">
                          {biz.location && (
                            <span className="inline-flex items-center gap-0.5">
                              <MapPin className="w-3 h-3" />
                              {biz.location}
                            </span>
                          )}
                          <span>· {biz.contacts?.length || 0} saved contact(s)</span>
                        </p>
                      </div>
                      <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-white border border-brand-200 text-brand-700">
                        {active && <Check className="w-3 h-3" />}
                        {Math.round((biz.score || 0) * 100)}%
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBizId('NEW');
                    setSelectedContactId('NEW');
                  }}
                  className={`w-full text-left rounded-xl border px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 transition ${
                    selectedBizId === 'NEW'
                      ? 'bg-ink-900 text-white border-ink-900'
                      : 'bg-ink-50 text-ink-600 border-ink-200 hover:border-ink-300'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create as a new business instead
                </button>
              </div>
            )}

            {selectedBizId === 'NEW' && (
              <div className="grid sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Business name (e.g. Kothari Textiles)"
                  className="h-10 px-3 rounded-xl border border-ink-200 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-600"
                />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Area / City (e.g. Bhiwandi)"
                  className="h-10 px-3 rounded-xl border border-ink-200 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-600"
                />
              </div>
            )}
          </div>

          {/* Step 2: Contact inside that Business */}
          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-ink-700 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-brand-700" />
              2. Person You Met
              <span className="text-[11px] font-normal text-ink-400">
                (multiple people stay under one business)
              </span>
            </label>

            {selectedBizId !== 'NEW' && availableContacts.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {availableContacts.map((c) => {
                  const active = selectedContactId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedContactId(c.id);
                        setContactName(c.name);
                        if (c.designation) setContactRole(c.designation);
                        if (!phone && c.phones?.[0]) setPhone(c.phones[0]);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                        active
                          ? 'bg-brand-600 text-white border-brand-600'
                          : 'bg-white text-ink-700 border-ink-200 hover:border-ink-300'
                      }`}
                    >
                      {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {c.name}
                      {c.designation && (
                        <span className={active ? 'text-brand-100' : 'text-ink-400'}>
                          · {c.designation}
                        </span>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSelectedContactId('NEW')}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                    selectedContactId === 'NEW'
                      ? 'bg-ink-900 text-white border-ink-900'
                      : 'bg-ink-50 text-ink-600 border-ink-200'
                  }`}
                >
                  <Plus className="w-3 h-3" />
                  New person
                </button>
              </div>
            )}

            {(selectedBizId === 'NEW' || selectedContactId === 'NEW') && (
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Person name (optional, e.g. Ramesh Kothari)"
                className="w-full h-10 px-3 rounded-xl border border-ink-200 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-600"
              />
            )}

            <div className="flex flex-wrap gap-1.5">
              {ROLE_CHIPS.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setContactRole(contactRole === role ? '' : role)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                    contactRole === role
                      ? 'bg-ink-900 text-white border-ink-900'
                      : 'bg-ink-50 text-ink-600 border-ink-200 hover:border-ink-300'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          {/* Step 3: Phone Number (Optional) */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-ink-700 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-brand-700" />
                3. Mobile Number (optional)
              </span>
              {checkingPhone && (
                <span className="inline-flex items-center gap-1 text-[11px] text-ink-400">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Matching...
                </span>
              )}
            </label>
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit WhatsApp / phone number"
              className="w-full h-11 px-3.5 rounded-xl border border-ink-200 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-600 tabular-nums"
            />

            {matchState.phone_conflict && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-medium">{matchState.phone_conflict.message}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBizId(matchState.phone_conflict.existing_business_id);
                      setSelectedContactId(matchState.phone_conflict.existing_contact_id);
                      setContactName(matchState.phone_conflict.existing_contact_name);
                    }}
                    className="text-[11px] font-semibold underline text-amber-900"
                  >
                    Switch to {matchState.phone_conflict.existing_contact_name}
                  </button>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-2.5 pt-1 pb-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 h-11 rounded-xl border border-ink-200 text-sm font-medium text-ink-600 hover:bg-ink-50 transition"
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-11 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold transition inline-flex items-center justify-center gap-2 shadow-subtle"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm & Save Visit
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
