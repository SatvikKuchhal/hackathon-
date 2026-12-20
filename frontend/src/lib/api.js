const TOKEN_KEY = 'fieldnote_auth_token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage restrictions
  }
}

export function clearToken() {
  setToken('');
}

async function request(path, { method = 'GET', body, isFormData = false, auth = true } = {}) {
  const headers = {};
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let res;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    const err = new Error('Could not reach the server. Please check your internet connection and try again.');
    err.status = 0;
    throw err;
  }

  let data = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json().catch(() => null);
  } else {
    const text = await res.text().catch(() => '');
    data = text ? { detail: text } : null;
  }

  if (!res.ok) {
    const message =
      data?.error ||
      data?.detail ||
      data?.message ||
      (res.status === 401
        ? 'Your session has expired. Please sign in again.'
        : res.status === 403
          ? 'You do not have access to view this section.'
          : res.status >= 500
            ? 'The service is temporarily busy. Please try again in a moment.'
            : 'Something went wrong. Please try again.');
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  health: () => request('/api/health', { auth: false }),

  register: ({ name, email, password, role }) =>
    request('/api/auth/register', {
      method: 'POST',
      body: { name, email, password, role },
      auth: false,
    }),

  login: ({ email, password }) =>
    request('/api/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    }),

  me: () => request('/api/auth/me'),

  analyzeVisit: ({ audioFile, transcript, roleHint, preview = false }) => {
    const form = new FormData();
    if (audioFile) {
      form.append('audio', audioFile);
    } else if (transcript) {
      form.append('transcript', transcript);
    }
    if (roleHint) {
      form.append('role_hint', roleHint);
    }
    const qs = preview ? '?preview=true' : '';
    return request(`/api/analyze${qs}`, {
      method: 'POST',
      body: form,
      isFormData: true,
    });
  },

  confirmVisit: ({ visit, entity }) =>
    request('/api/visits/confirm', {
      method: 'POST',
      body: { visit, entity },
    }),

  matchEntity: ({ business_name, contact_name, location, phone }) =>
    request('/api/match-entity', {
      method: 'POST',
      body: { business_name, contact_name, location, phone },
    }),

  getBusinesses: () => request('/api/businesses'),

  getBusiness: (id) => request(`/api/businesses/${encodeURIComponent(id)}`),

  getVisits: (visitorId) => {
    const qs = visitorId ? `?visitor_id=${encodeURIComponent(visitorId)}` : '';
    return request(`/api/visits${qs}`);
  },

  deleteVisit: (id) =>
    request(`/api/visits/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getHosts: () => request('/api/hosts'),

  getHost: (hostKey) => request(`/api/hosts/${encodeURIComponent(hostKey)}`),

  getVisitors: () => request('/api/visitors'),

  getManagerSummary: () => request('/api/manager-summary'),
};
