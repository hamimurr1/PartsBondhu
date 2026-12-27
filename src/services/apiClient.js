/**
 * Centralized API Client for PartsBondhu Frontend -> Node/Express Backend
 * Uses environment-based configuration (`VITE_API_BASE_URL` with `/api/v1` proxy fallback).
 */

const rawBaseUrl =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || '/api/v1';

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');
export const TOKEN_STORAGE_KEY = 'partsbondhu_token';

/**
 * Resolves an API path against API_BASE_URL without duplicating the /api/v1 prefix.
 * Leaves absolute http(s) URLs untouched.
 */
export function resolveApiUrl(path = '') {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (API_BASE_URL.endsWith('/api/v1') && normalizedPath.startsWith('/api/v1/')) {
    return `${API_BASE_URL}${normalizedPath.slice('/api/v1'.length)}`;
  }
  return `${API_BASE_URL}${normalizedPath}`;
}

export function getStoredToken() {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (typeof window === 'undefined') return;
    if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function apiRequest(path, { method = 'GET', body, headers = {}, timeoutMs = 8000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const token = getStoredToken();
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const requestHeaders = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };

  try {
    const res = await fetch(resolveApiUrl(path), {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : (isFormData ? body : JSON.stringify(body)),
      signal: controller.signal,
    });

    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : null;

    if (!res.ok) {
      const error = new Error(data?.message || `HTTP ${res.status}`);
      error.status = res.status;
      error.code = data?.code || 'API_ERROR';
      error.isNetworkError = false;
      throw error;
    }

    return data;
  } catch (err) {
    if (err.name === 'AbortError' || err.isNetworkError === undefined) {
      const netErr = new Error(err.message || 'Backend API unreachable');
      netErr.isNetworkError = true;
      throw netErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
