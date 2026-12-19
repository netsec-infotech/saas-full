// Swaps recorded while the phone is offline are kept on the device and sent when the connection returns.
import { api, ApiError } from './api';

const KEY = 'evegah_staff_swap_queue';
export type QueuedSwap = { at: string; body: Record<string, unknown> };

export const queued = (): QueuedSwap[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]') as QueuedSwap[];
  } catch {
    return [];
  }
};
const save = (q: QueuedSwap[]) => {
  localStorage.setItem(KEY, JSON.stringify(q));
  window.dispatchEvent(new Event('staff-queue'));
};
export const enqueueSwap = (body: Record<string, unknown>) => save([...queued(), { at: new Date().toISOString(), body }]);

let running = false;
/** Send queued swaps oldest first. Stops at the first failure so nothing is lost or reordered. */
export async function flushSwaps(): Promise<number> {
  if (running || !navigator.onLine) return 0;
  running = true;
  let sent = 0;
  try {
    for (let next = queued()[0]; next; next = queued()[0]) {
      const time = new Date(next.at).toLocaleString('en-IN');
      await api.post('/batteries/swap', { ...next.body, notes: `${next.body.notes || ''} Recorded offline at ${time}`.trim() });
      save(queued().slice(1));
      sent++;
    }
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
  } finally {
    running = false;
  }
  return sent;
}
