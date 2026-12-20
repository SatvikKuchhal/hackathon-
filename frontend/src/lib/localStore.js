const EDITS_KEY = 'fieldnote_visit_edits_v1';
const PHONES_KEY = 'fieldnote_client_phones_v1';
const DONE_PROMISES_KEY = 'fieldnote_done_promises_v1';
const DONE_FOLLOWUPS_KEY = 'fieldnote_done_followups_v1';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota / storage restrictions
  }
}

// --- Client Phone Numbers (keyed by host_key) ---

export function getAllClientPhones() {
  return readJson(PHONES_KEY, {});
}

export function getClientPhone(hostKey) {
  if (!hostKey) return '';
  const all = getAllClientPhones();
  return all[hostKey] || '';
}

export function saveClientPhone(hostKey, phone) {
  if (!hostKey) return '';
  const cleaned = String(phone || '').trim();
  const all = getAllClientPhones();
  if (cleaned) {
    all[hostKey] = cleaned;
  } else {
    delete all[hostKey];
  }
  writeJson(PHONES_KEY, all);
  return cleaned;
}

export function normalizePhoneForWhatsApp(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  // Auto-add India country code for standard 10-digit numbers
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone, message) {
  const waDigits = normalizePhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message || '');
  return waDigits
    ? `https://wa.me/${waDigits}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildTelUrl(phone) {
  const cleaned = String(phone || '').replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : '';
}

// --- Visit Inline Edits (keyed by visit.id) ---

export function getAllVisitEdits() {
  return readJson(EDITS_KEY, {});
}

export function saveVisitEdit(visitId, patch) {
  if (!visitId) return null;
  const all = getAllVisitEdits();
  const next = {
    ...(all[visitId] || {}),
    ...patch,
    updated_at: new Date().toISOString(),
  };
  all[visitId] = next;
  writeJson(EDITS_KEY, all);
  return next;
}

export function applyVisitOverlay(visit) {
  if (!visit) return null;
  const edit = getAllVisitEdits()[visit.id];
  if (!edit) return visit;
  return {
    ...visit,
    ...edit,
    _edited: true,
  };
}

export function applyVisitsOverlay(visits) {
  if (!Array.isArray(visits)) return [];
  const edits = getAllVisitEdits();
  return visits.map((v) => (edits[v.id] ? { ...v, ...edits[v.id], _edited: true } : v));
}

// --- Done Checkboxes for Promises & Follow-ups ---

export function promiseKey(scopeId, bucket, text) {
  return `${scopeId || 'global'}::${bucket}::${String(text || '').trim().toLowerCase()}`;
}

export function getDonePromises() {
  return readJson(DONE_PROMISES_KEY, {});
}

export function isPromiseDone(scopeId, bucket, text) {
  const all = getDonePromises();
  return Boolean(all[promiseKey(scopeId, bucket, text)]);
}

export function togglePromiseDone(scopeId, bucket, text) {
  const key = promiseKey(scopeId, bucket, text);
  const all = getDonePromises();
  const nextVal = !all[key];
  if (nextVal) {
    all[key] = true;
  } else {
    delete all[key];
  }
  writeJson(DONE_PROMISES_KEY, all);
  return nextVal;
}

export function getDoneFollowUps() {
  return readJson(DONE_FOLLOWUPS_KEY, {});
}

export function isFollowUpDone(visitId) {
  if (!visitId) return false;
  return Boolean(getDoneFollowUps()[visitId]);
}

export function toggleFollowUpDone(visitId) {
  if (!visitId) return false;
  const all = getDoneFollowUps();
  const nextVal = !all[visitId];
  if (nextVal) {
    all[visitId] = true;
  } else {
    delete all[visitId];
  }
  writeJson(DONE_FOLLOWUPS_KEY, all);
  return nextVal;
}
