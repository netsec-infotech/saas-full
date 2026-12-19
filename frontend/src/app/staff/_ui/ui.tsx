'use client';
/* eslint-disable @next/next/no-img-element -- small local product cut-outs, no optimisation needed */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { productImage, socTone } from '../_lib/format';

/* ---------- icons (stroke, 24px grid) ---------- */
const P: Record<string, string> = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10',
  ride: 'M5 17a2.5 2.5 0 1 0 0 .01M19 17a2.5 2.5 0 1 0 0 .01M7.5 17h6l3-7h-4M14 6h3l2 11',
  battery: 'M7 6h10a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM10 3h4M12.5 10l-2 3.5h3l-2 3.5',
  fleet: 'M4 7h16M4 12h16M4 17h10',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  plus: 'M12 5v14M5 12h14',
  back: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  check: 'M5 12.5l4.5 4.5L19 7',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  swap: 'M7 7h11l-3-3M17 17H6l3 3',
  extend: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v8M8 12h8',
  return: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  retain: 'M17 3l4 4-4 4M3 11V9a2 2 0 0 1 2-2h16M7 21l-4-4 4-4M21 13v2a2 2 0 0 1-2 2H3',
  wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h4',
  logout: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
  alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  x: 'M6 6l12 12M18 6 6 18',
  scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16',
  camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
};
export function Icon({ name, size = 22 }: { name: keyof typeof P | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name] || ''} />
    </svg>
  );
}

/* ---------- availability arc (270°) ---------- */
export function Ring({ value, max, label, display, small }: { value: number; max: number; label: string; display?: string; small?: boolean }) {
  const pct = Math.max(0, Math.min(1, max ? value / max : 0));
  const arc = 75; // 270° of a 100-unit circle
  return (
    <div className={`ringwrap${small ? ' sm' : ''}`} role="img" aria-label={`${display ?? value} ${label}`}>
      <svg className="ring" viewBox="0 0 200 200" aria-hidden="true">
        <g transform="rotate(135 100 100)">
          <circle className="tr" cx="100" cy="100" r="90" pathLength={100} strokeDasharray={`${arc} 100`} />
          {pct > 0 ? <circle className="va" cx="100" cy="100" r="90" pathLength={100} strokeDasharray={`${(arc * pct).toFixed(2)} 100`} /> : null}
        </g>
      </svg>
      <div className="ringc">
        <div className="big">{display ?? value}</div>
        <div className="lbl">{label}</div>
      </div>
    </div>
  );
}

/* ---------- charge bar ---------- */
export function Cells({ pct, small }: { pct: number; small?: boolean }) {
  const p = Math.max(0, Math.min(100, pct));
  return (
    <span className={`cells ${socTone(p)}${small ? ' sm' : ''}`} role="img" aria-label={`${Math.round(p)}% charge`}>
      <i style={{ width: `${p}%` }} />
    </span>
  );
}

export function BattGlyph({ soc }: { soc: number }) {
  return (
    <span className={`batt ${socTone(soc)}`} aria-hidden="true">
      <i style={{ height: `${Math.max(8, Math.min(100, soc))}%` }} />
    </span>
  );
}

export function Thumb({ model, code, large }: { model?: string | null; code?: string | null; large?: boolean }) {
  return (
    <span className={`thimg${large ? ' lg' : ''}`}>
      <img src={productImage(model, code)} alt="" />
    </span>
  );
}

/* ---------- header panel ---------- */
export function Header({ title, sub, back, right, children, step }: {
  title: string; sub?: string; back?: string | true | (() => void); right?: ReactNode; children?: ReactNode; step?: [number, number];
}) {
  const router = useRouter();
  return (
    <header className="cluster">
      <div className="topbar">
        {back ? (
          typeof back !== 'string' ? (
            <button className="ib" onClick={() => (back === true ? router.back() : back())} aria-label="Back"><Icon name="back" /></button>
          ) : (
            <Link className="ib" href={back} aria-label="Back"><Icon name="back" /></Link>
          )
        ) : null}
        <div className="grow">
          {sub ? <div className="xs c2">{sub}</div> : null}
          <h1 className="h1 ell">{title}</h1>
        </div>
        {right}
      </div>
      {step ? (
        <div className="stp" aria-label={`Step ${step[0]} of ${step[1]}`}>
          {Array.from({ length: step[1] }, (_, i) => <i key={i} className={i < step[0] ? 'on' : ''} />)}
        </div>
      ) : null}
      {children}
    </header>
  );
}

/* ---------- form field ---------- */
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className={`fld${error ? ' err' : ''}`}>
      <span>{label}</span>
      {children}
      {error || hint ? <em className="hint" style={{ fontStyle: 'normal' }}>{error || hint}</em> : null}
    </label>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Skeleton({ h = 72, n = 3 }: { h?: number; n?: number }) {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading">
      {Array.from({ length: n }, (_, i) => <div key={i} className="skel" style={{ height: h }} />)}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="between" style={{ marginBottom: 12 }}>
          <h2 className="h2">{title}</h2>
          <button className="ib l" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------- toast ---------- */
type ToastMsg = { text: string; error?: boolean } | null;
const ToastCtx = createContext<(text: string, error?: boolean) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg>(null);
  const show = useCallback((text: string, error?: boolean) => setMsg({ text, error }), []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3600);
    return () => clearTimeout(t);
  }, [msg]);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg ? <div className={`toast${msg.error ? ' er' : ''}`} role="status">{msg.text}</div> : null}
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ---------- small hook for loading data ---------- */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setLoading(true);
    fn()
      .then((d) => { if (live) { setData(d); setError(null); } })
      .catch((e: Error) => { if (live) setError(e.message); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, error, loading, reload: () => setTick((t) => t + 1) };
}
