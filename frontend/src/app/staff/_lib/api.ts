// API client for the staff app. Uses the signed-in employee's own token only
// (no shared keys), so it keeps working once the backend requires real logins everywhere.

export type StaffUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  zone: string;
  mobile?: string;
  evegahRole?: string;
};

/** Booking work (register, extend, exchange, return) is for booking staff; technicians swap and service. */
export const canBook = (u: StaffUser) => u.evegahRole !== 'battery_technician';

const TOKEN_KEY = 'evegah_staff_token';
const USER_KEY = 'evegah_staff_user';

export function getSession(): { token: string; user: StaffUser } | null {
  if (typeof window === 'undefined') return null;
  const token = localStorage.getItem(TOKEN_KEY);
  const raw = localStorage.getItem(USER_KEY);
  if (!token || !raw) return null;
  try {
    return { token, user: JSON.parse(raw) as StaffUser };
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: StaffUser) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const session = getSession();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (session) headers.Authorization = `Bearer ${session.token}`;

  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('No connection. Check your internet and try again.', 0);
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* empty or non-JSON body */
  }

  if (res.status === 401 && path !== '/users/login') {
    clearSession();
    if (typeof window !== 'undefined') window.location.replace('/staff/login?expired=1');
    throw new ApiError('Your session has ended. Please sign in again.', 401);
  }
  if (!res.ok) {
    const d = (data || {}) as { message?: string; error?: string; details?: string };
    throw new ApiError(d.message || d.error || `Something went wrong (${res.status}).`, res.status);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
};

export const q = (params: Record<string, string | number | undefined | null>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') s.set(k, String(v));
  const str = s.toString();
  return str ? `?${str}` : '';
};
