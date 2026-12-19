'use client';
/* eslint-disable @next/next/no-img-element -- previews are in-memory data URLs */
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Field, Icon, Sheet, useToast } from './ui';

/** Shrink a camera photo so a full set of documents stays small enough to send on mobile data. */
async function shrink(file: File, max = 1280, quality = 0.7): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** One photo slot: opens the camera on phones, the file picker elsewhere. */
export function Shot({ label, value, onChange, error, front }: { label: string; value?: string; onChange: (dataUrl: string) => void; error?: boolean; front?: boolean }) {
  const toast = useToast();
  return (
    <label className={`shot${value ? ' has' : ''}${error ? ' bad' : ''}`}>
      {value ? <img src={value} alt="" /> : <Icon name="camera" />}
      <span>{value ? `${label} · retake` : label}</span>
      <input
        type="file" accept="image/*" capture={front ? 'user' : 'environment'} aria-label={label}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          try {
            onChange(await shrink(file));
          } catch {
            toast('That photo could not be read. Take it again.', true);
          }
        }}
      />
    </label>
  );
}

/** Finger or stylus signature, returned as a PNG data URL. */
export function SignaturePad({ value, onChange }: { value: string; onChange: (dataUrl: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  useEffect(() => {
    const c = ref.current!;
    const k = window.devicePixelRatio || 1;
    c.width = c.clientWidth * k;
    c.height = c.clientHeight * k;
    const g = c.getContext('2d')!;
    g.scale(k, k);
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#191C20';
  }, []);

  const at = (e: PointerEvent) => {
    const b = ref.current!.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top] as const;
  };
  return (
    <div>
      <canvas
        ref={ref} className="sign" role="img" aria-label={value ? 'Rider signature captured' : 'Signature area, empty'}
        onPointerDown={(e) => { drawing.current = true; ref.current!.setPointerCapture(e.pointerId); const g = ref.current!.getContext('2d')!; g.beginPath(); g.moveTo(...at(e)); }}
        onPointerMove={(e) => { if (!drawing.current) return; const g = ref.current!.getContext('2d')!; g.lineTo(...at(e)); g.stroke(); }}
        onPointerUp={() => { if (!drawing.current) return; drawing.current = false; onChange(ref.current!.toDataURL('image/png')); }}
        onPointerCancel={() => { drawing.current = false; }}
      />
      <div className="between" style={{ marginTop: 6 }}>
        <span className="xs c3">Rider signs with a finger</span>
        <button type="button" className="btn s sm" onClick={() => { const c = ref.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); onChange(''); }}>Clear</button>
      </div>
    </div>
  );
}

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorCtor = new (o: { formats: string[] }) => Detector;

/** QR / barcode scanner sheet. Falls back to typing the code where the browser cannot scan. */
export function ScanSheet({ open, title, onClose, onCode }: { open: boolean; title: string; onClose: () => void; onCode: (code: string) => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <ScanBody onCode={onCode} />
    </Sheet>
  );
}

function ScanBody({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const cb = useRef(onCode);
  const [note, setNote] = useState('');
  const [typed, setTyped] = useState('');
  useEffect(() => { cb.current = onCode; }, [onCode]);

  useEffect(() => {
    const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
    let stream: MediaStream | null = null;
    let timer = 0;
    let live = true;
    (async () => {
      if (!Ctor || !navigator.mediaDevices?.getUserMedia) {
        setNote('This phone’s browser can’t scan. Type the code instead.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!live) return stream.getTracks().forEach((t) => t.stop());
        video.current!.srcObject = stream;
        await video.current!.play();
        const det = new Ctor({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13'] });
        const tick = async () => {
          if (!live) return;
          const hit = await det.detect(video.current!).catch(() => []);
          if (live && hit[0]?.rawValue) return cb.current(hit[0].rawValue);
          timer = window.setTimeout(tick, 200);
        };
        tick();
      } catch {
        if (live) setNote('Camera is blocked. Allow it in the browser, or type the code.');
      }
    })();
    return () => {
      live = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <>
      {note ? <div className="bn wn" style={{ marginBottom: 14 }}>{note}</div> : <div className="cam" style={{ marginBottom: 14 }}><video ref={video} muted playsInline /></div>}
      <form onSubmit={(e) => { e.preventDefault(); if (typed.trim()) onCode(typed.trim()); }}>
        <Field label="Or type the code"><input className="mono" value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" /></Field>
        <button className="btn" disabled={!typed.trim()}>Use this code</button>
      </form>
    </>
  );
}

/** A sticker may hold the bare code or a link containing it. */
export const matchCode = <T,>(raw: string, list: T[], keys: (x: T) => (string | null | undefined)[]) => {
  const r = raw.trim().toUpperCase();
  const has = (k: string) => r.split(/[^A-Z0-9-]+/).includes(k.toUpperCase());
  return list.find((x) => keys(x).some((k) => !!k && (k.toUpperCase() === r || has(k))));
};
