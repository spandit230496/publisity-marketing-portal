// Frappe API client — session-cookie based, same-origin proxied.
// The Vite dev server and the nginx prod build both proxy /api to the Frappe
// backend (see vite.config.js and the nginx site), so requests are same-origin
// and the Frappe session cookie flows automatically.

const BASE = ''; // same-origin; Vite/nginx proxy handles /api -> Frappe

// CSRF token fetched after login (Frappe 16: once a session has csrf_token
// generated, unsafe methods require X-Frappe-CSRF-Token or they throw
// CSRFTokenError "Invalid Request"). Mirrors frappe.csrf_token on the Desk.
let csrfToken = null;
export function setCsrfToken(t) { csrfToken = t; }
export function getCsrfToken() { return csrfToken; }

async function request(method, path, body, opts = {}) {
  const { skipErrorToast } = opts;
  const url = BASE + path;
  const config = {
    method,
    credentials: 'include',
    headers: { Accept: 'application/json' },
  };
  // Unsafe methods need the CSRF token once one exists for the session.
  if (method !== 'GET' && method !== 'HEAD' && csrfToken) {
    config.headers['X-Frappe-CSRF-Token'] = csrfToken;
  }
  if (body !== undefined && body !== null) {
    config.headers['Content-Type'] = 'application/json';
    config.body = JSON.stringify(body);
  }
  const res = await fetch(url, config);
  let data = null;
  try {
    data = await res.json();
  } catch (e) {
    data = null;
  }
  if (!res.ok) {
    const msg =
      (data && (data.message || data._server_messages && JSON.parse(data._server_messages)[0]?.message)) ||
      data?.exc_type ||
      `HTTP ${res.status}`;
    const err = new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
    err.status = res.status;
    err.data = data;
    if (!skipErrorToast) toastError(err.message);
    throw err;
  }
  return data;
}

// Minimal toast hook to avoid circular import; set by App.
let toastFn = null;
export function setToastHandler(fn) { toastFn = fn; }
export function toastError(msg) {
  if (toastFn) toastFn(msg, 'error');
  else console.error('[api]', msg);
}

// Whitelisted method call: POST /api/method/<method> with { ...args }
export function callMethod(method, args = {}) {
  return request('POST', `/api/method/${method}`, args);
}

// Frappe REST resource
export const frappe = {
  // List via POST /api/method/frappe.client.get_list (GET /api/resource with
  // fields is unreliable on Frappe 16.68 — returns 404 when fields is set).
  // Returns { message: [ ...rows ] }.
  getList: (doctype, params = {}) => {
    const body = { doctype, ...params };
    // Convert filters/fields JSON strings back to objects for the RPC body.
    if (typeof body.filters === 'string') body.filters = JSON.parse(body.filters);
    if (typeof body.fields === 'string') body.fields = JSON.parse(body.fields);
    return request('POST', `/api/method/frappe.client.get_list`, body);
  },
  getDoc: (doctype, name, params = {}) => {
    // GET /api/resource/<doctype>/<name> returns "Not Found" through the Vite
    // proxy on Frappe 16.68 (the doctype URL-segment with a space doesn't match
    // the route after proxying). Use POST /api/method/frappe.client.get instead
    // (same as getList). Returns { message: <doc> }.
    const body = { doctype, name, ...params };
    return request('POST', `/api/method/frappe.client.get`, body);
  },
  // create/update/delete also go through POST /api/method/frappe.client.* —
  // /api/resource/ routes return "Not Found" through the Vite proxy.
  create: (doctype, data) => request('POST', `/api/method/frappe.client.insert`, { doc: { doctype, ...data } }),
  update: (doctype, name, data) => {
    // set_value only handles a single fieldname/value; for multi-field edits,
    // fall back to frappe.client.set_value per field (idempotent) — but the
    // simplest robust path is set_value on each field we pass.
    const entries = Object.entries(data);
    if (entries.length === 0) return Promise.resolve({ message: {} });
    if (entries.length === 1) {
      const [fieldname, value] = entries[0];
      return request('POST', `/api/method/frappe.client.set_value`, { doctype, name, fieldname, value });
    }
    // multi-field: run sequentially; set_value accepts a single field per call.
    return entries.reduce(
      (p, [fieldname, value]) => p.then(() =>
        request('POST', `/api/method/frappe.client.set_value`, { doctype, name, fieldname, value })
      ),
      Promise.resolve()
    ).then(() => request('POST', `/api/method/frappe.client.get`, { doctype, name }));
  },
  delete: (doctype, name) =>
    request('POST', `/api/method/frappe.client.delete`, { doctype, name }),
};

// Auth endpoints
export const auth = {
  login: (usr, pwd) => request('POST', '/api/method/login', { usr, pwd }),
  logout: () => request('POST', '/api/method/logout', {}),
  getLoggedUser: () => request('GET', '/api/method/frappe.auth.get_logged_user'),
  getCurrentUserInfo: () => request('GET', '/api/method/frappe.auth.get_user_info'),
  // Fetch + cache the session CSRF token (needed for unsafe methods once a
  // session has one generated — e.g. after visiting the Desk).
  getCsrfToken: async () => {
    try {
      const res = await request('GET', '/api/method/whatsapp_marketing.api.health.get_csrf_token', null, {
        skipErrorToast: true,
      });
      if (res && res.message) setCsrfToken(res.message);
      return res?.message || null;
    } catch (e) {
      return null; // no session / not generated yet — safe to ignore
    }
  },
};

// Business identification + dashboard
export const biz = {
  // Returns {businesses: [...], totals: {...}} — aggregates across user's businesses
  dashboard: (business) => callMethod('whatsapp_marketing.api.health.dashboard', { business }),
  campaignTrend: (business, days = 30) =>
    callMethod('whatsapp_marketing.api.health.campaign_trend', { business, days }),
};
