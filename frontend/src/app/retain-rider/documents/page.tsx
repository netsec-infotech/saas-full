'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import CameraCaptureModal from '@/components/CameraCaptureModal';
import { api, getBaseUrl } from '@/lib/api';

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
.nr-shell{display:flex;min-height:100vh;background:#fff;font-family:Inter,sans-serif;}
.nr-main{margin-left:230px;display:flex;flex-direction:column;min-height:100vh;flex:1;min-width:0;background:#fff;}
.nr-page{flex:1;padding:20px 22px 70px; }
.nr-bc{display:flex;align-items:center;gap:7px;padding:14px 0 0;font-size:12px;color:#9CA3AF;}
.nr-bc a{color:#9CA3AF;text-decoration:none;} .nr-bc a:hover{color:#2A195C;} .nr-bc-sep{color:#D1D5DB;} .nr-bc-cur{color:#2A195C;font-weight:600;}
.nr-title-row{display:flex;align-items:flex-start;justify-content:space-between;margin:14px 0 20px;gap:16px;}
.nr-h1{font-size:24px;font-weight:800;color:#111827;line-height:1.2;margin:0;}
.nr-sub{font-size:13px;color:#6B7280;margin-top:4px;}
.nr-back-btn{display:flex;align-items:center;gap:7px;padding:10px 20px;background:#fff;border:1.5px solid #E5E7EB;border-radius:10px;font-size:13px;font-weight:600;color:#374151;cursor:pointer;white-space:nowrap;font-family:inherit;box-shadow:0 1px 3px rgba(0,0,0,.06);transition:border-color .15s;flex-shrink:0;}
.nr-back-btn:hover{border-color:#2A195C;color:#2A195C;}
.nr-stepper{display:flex;align-items:center;background:#fff;border:1px solid #E5E7EB;border-radius:14px;padding:18px 24px;margin-bottom:22px;box-shadow:0 1px 4px rgba(0,0,0,.05);}
.nr-step-wrap{display:flex;align-items:center;flex:1;}
.nr-step{display:flex;align-items:center;gap:10px;}
.nr-step-num{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;flex-shrink:0;}
.nr-step-num.active{background:#2A195C;color:#fff;} .nr-step-num.done{background:#22C55E;color:#fff;} .nr-step-num.pend{background:#fff;color:#9CA3AF;border:2px solid #E5E7EB;}
.nr-step-label{font-size:13px;font-weight:600;color:#111827;white-space:nowrap;} .nr-step-label.pend{color:#9CA3AF;font-weight:500;}
.nr-step-stat{font-size:11.5px;margin-top:2px;white-space:nowrap;}
.nr-step-stat.active-s{color:#2A195C;} .nr-step-stat.done-s{color:#22C55E;} .nr-step-stat.pend-s{color:#9CA3AF;}
.nr-step-line{flex:1;height:2px;background:#E5E7EB;margin:0 14px;min-width:16px;} .nr-step-line.done-l{background:#22C55E;}
.nr-layout{display:grid;grid-template-columns:1fr 296px;gap:20px;align-items:start;}
.nr-card{background:#fff;border:1px solid #E5E7EB;border-radius:14px;box-shadow:0 1px 4px rgba(0,0,0,.06);overflow:hidden;margin-bottom:16px;}
.nr-card-body{padding:20px 24px;}
.nr-footer-card{background:#fff;border:1px solid #E5E7EB;border-radius:14px;padding:16px 24px;display:flex;align-items:center;justify-content:space-between;box-shadow:0 1px 4px rgba(0,0,0,.06);}
.nr-prev-btn{display:flex;align-items:center;gap:6px;padding:10px 18px;background:#fff;border:1.5px solid #E5E7EB;border-radius:10px;font-size:13px;font-weight:600;color:#374151;cursor:pointer;font-family:inherit;transition:border-color .15s;}
.nr-prev-btn:hover{border-color:#2A195C;color:#2A195C;}
.nr-continue-btn{display:flex;align-items:center;gap:7px;padding:11px 26px;background:#2A195C;color:#fff;border:none;border-radius:10px;font-size:13.5px;font-weight:700;cursor:pointer;font-family:inherit;transition:background .15s;box-shadow:0 2px 8px rgba(79,70,229,.3);}
.nr-continue-btn:hover{background:#4338CA;}
.rr-doc-row{display:flex;align-items:center;justify-content:space-between;padding:13px 0;border-bottom:1px solid #F3F4F6;}
.rr-doc-row:last-child{border-bottom:none;}
.rr-doc-left{display:flex;align-items:center;gap:12px;}
.rr-doc-ic{width:38px;height:38px;border-radius:9px;background:#EEF2FF;display:flex;align-items:center;justify-content:center;color:#2A195C;flex-shrink:0;}
.rr-doc-name{font-size:13px;font-weight:700;color:#111827;}
.rr-doc-note{font-size:11.5px;color:#9CA3AF;margin-top:2px;}
.rr-doc-right{display:flex;align-items:center;gap:10px;}
.rr-status-badge{display:flex;align-items:center;gap:5px;border-radius:7px;font-size:11.5px;font-weight:700;padding:4px 11px;}
.rr-status-ok{background:#DCFCE7;color:#16A34A;}
.rr-view-btn{display:flex;align-items:center;gap:5px;padding:7px 12px;background:#fff;border:1.5px solid #E5E7EB;border-radius:8px;font-size:12.5px;font-weight:600;color:#374151;cursor:pointer;font-family:inherit;transition:border-color .15s;}
.rr-view-btn:hover{border-color:#2A195C;color:#2A195C;}
.rr-photo-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:4px;}
.rr-photo-box{border:1.5px dashed #C7D2FE;border-radius:10px;background:#F5F3FF;height:90px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;cursor:pointer;transition:all .15s;}
.rr-photo-box:hover{border-color:#2A195C;background:#EEF2FF;}
.rr-photo-box.uploaded{border-style:solid;border-color:#22C55E;background:#F0FDF4;}
.rr-photo-label{font-size:11.5px;color:#6B7280;font-weight:600;text-align:center;}
.rr-kyc-section{background:#F0FDF4;border:1px solid #BBF7D0;border-radius:12px;padding:14px 18px;margin-bottom:18px;display:flex;align-items:flex-start;gap:12px;}
.rr-kyc-ic-wrap{width:36px;height:36px;border-radius:9px;background:#22C55E;display:flex;align-items:center;justify-content:center;color:#fff;flex-shrink:0;}
.rr-kyc-title{font-size:13.5px;font-weight:700;color:#166534;margin-bottom:4px;}
.rr-kyc-sub{font-size:12.5px;color:#15803D;}
.rr-kyc-meta-row{display:flex;align-items:center;gap:16px;margin-top:8px;flex-wrap:wrap;}
.rr-kyc-meta{display:flex;align-items:center;gap:5px;font-size:12px;color:#166534;font-weight:600;}
.rr-kyc-detail-badge{display:flex;align-items:center;gap:5px;padding:4px 10px;background:#DCFCE7;border-radius:6px;font-size:11.5px;font-weight:700;color:#16A34A;}
.rr-sec-hdr{font-size:14px;font-weight:700;color:#111827;margin-bottom:4px;display:flex;align-items:center;gap:8px;}
.rr-sec-sub{font-size:12px;color:#6B7280;margin-bottom:14px;}
.nr-rp{display:flex;flex-direction:column;gap:16px;position:sticky;top:80px;}
.nr-rp-card{background:#fff;border:1px solid #E5E7EB;border-radius:14px;box-shadow:0 1px 4px rgba(0,0,0,.06);overflow:hidden;}
.nr-rp-hdr{display:flex;align-items:center;gap:9px;padding:14px 18px;border-bottom:1px solid #E5E7EB;}
.nr-rp-title{font-size:13.5px;font-weight:700;color:#111827;}
.nr-rp-body{padding:12px 18px 14px;}
.nr-rp-row{display:flex;align-items:flex-start;justify-content:space-between;padding:7px 0;border-bottom:1px solid #F9FAFB;font-size:12.5px;}
.nr-rp-row:last-child{border-bottom:none;} .nr-rp-label{color:#6B7280;} .nr-rp-val{font-weight:600;color:#111827;}
.nr-help-body{padding:14px 18px 16px;} .nr-help-sub{font-size:13px;color:#6B7280;margin-bottom:12px;}
.nr-help-btn{width:100%;padding:10px;background:#2A195C;color:#fff;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;border:none;font-family:inherit;}
.nr-help-btn:hover{background:#4338CA;}
.nr-checklist-row{display:flex;align-items:center;gap:9px;padding:7px 18px;font-size:12.5px;color:#374151;border-bottom:1px solid #F9FAFB;}
.nr-checklist-row:last-child{border-bottom:none;}
.nr-cl-check{width:20px;height:20px;border-radius:50%;background:#DCFCE7;display:flex;align-items:center;justify-content:center;flex-shrink:0;color:#16A34A;}
`;

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2 as number, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const SV = ({ s = 14, children, ...p }: { s?: number; children: React.ReactNode } & React.SVGProps<SVGSVGElement>) => (<svg width={s} height={s} viewBox="0 0 24 24" {...S} {...p}>{children}</svg>);
const ILeft = () => <SV s={13}><polyline points="15 18 9 12 15 6" /></SV>;
const ICheck = ({ s = 13 }: { s?: number }) => <SV s={s}><polyline points="20 6 9 17 4 12" /></SV>;
const IArr = ({ s = 12 }: { s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>;
const IFile = () => <SV s={14}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></SV>;
const IUser = () => <SV s={14}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></SV>;
const ICamera = () => <SV s={18} stroke="#9CA3AF"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></SV>;
const IShield = () => <SV s={14}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></SV>;
const IEye = () => <SV s={13}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></SV>;
const ICal = () => <SV s={13}><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></SV>;
const ICar = () => <SV s={14}><path d="M5 17H3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v9a2 2 0 0 1-2 2h-3" /><circle cx="7.5" cy="17.5" r="2.5" /><circle cx="17.5" cy="17.5" r="2.5" /></SV>;

const STEPS = [
  { n: 1, label: 'Rider Search', stat: 'Completed', state: 'done' },
  { n: 2, label: 'Rental Details', stat: 'Completed', state: 'done' },
  { n: 3, label: 'Payment & Charges', stat: 'Completed', state: 'done' },
  { n: 4, label: 'Documents', stat: 'In Progress', state: 'active' },
  { n: 5, label: 'Review & Confirm', stat: 'Pending', state: 'pend' },
];
const KYC_DOCS = [
  { name: 'Aadhaar Card', note: 'Front & Back side' },
  { name: 'Driving License', note: 'Valid and clear photo' },
  { name: 'PAN Card', note: 'Clearly visible' },
  { name: 'Address Proof', note: 'Utility bill or bank statement' },
  { name: 'Profile Photo', note: 'Clear face photo' },
];
const VEHICLE_PHOTOS = [
  { label: 'Front View', uploaded: true },
  { label: 'Rear View', uploaded: true },
  { label: 'Left Side View', uploaded: true },
  { label: 'Right Side View', uploaded: true },
  { label: 'Odometer View', uploaded: false },
  { label: 'Chassis Number', uploaded: false },
];
const CHECKLIST = ['Aadhaar Card', 'Driving License', 'PAN Card', 'Address Proof', 'Profile Photo', 'Vehicle Images'];

/* ═══════════ Rider Digital Signature Canvas ═══════════ */
function SignaturePad({ storageKey = 'evegah_retain_doc_signature' }: { storageKey?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved && canvasRef.current) {
      const img = new Image();
      img.onload = () => {
        const ctx = canvasRef.current?.getContext('2d');
        if (ctx && canvasRef.current) {
          ctx.drawImage(img, 0, 0, canvasRef.current.width, canvasRef.current.height);
          setHasSignature(true);
        }
      };
      img.src = saved;
    }
  }, [storageKey]);

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2A195C';
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSignature(true);
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      const dataUrl = canvas.toDataURL('image/png');
      try { localStorage.setItem(storageKey, dataUrl); } catch (_) {}
    }
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
    try { localStorage.removeItem(storageKey); } catch (_) {}
  };

  return (
    <div style={{ background: '#FAF9FF', border: '1.5px dashed #CBD5E1', borderRadius: '12px', padding: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <span style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>
          ✍️ Draw Rider Signature with Mouse or Touch
        </span>
        {hasSignature && (
          <button
            type="button"
            onClick={clearSignature}
            style={{
              fontSize: '11.5px',
              fontWeight: 700,
              color: '#EF4444',
              background: '#FEE2E2',
              border: 'none',
              padding: '4px 10px',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            Clear / Redo
          </button>
        )}
      </div>
      <canvas
        ref={canvasRef}
        width={500}
        height={130}
        onMouseDown={startDrawing}
        onMouseMove={draw}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
        onTouchStart={startDrawing}
        onTouchMove={draw}
        onTouchEnd={stopDrawing}
        style={{
          width: '100%',
          maxWidth: '500px',
          height: '130px',
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '8px',
          cursor: 'crosshair',
          touchAction: 'none',
          display: 'block'
        }}
      />
      <div style={{ fontSize: '11px', color: '#64748B', marginTop: '6px' }}>
        Sign within the box. Digital signature is securely captured with booking records.
      </div>
    </div>
  );
}

/* ═══════════ Additional Comments Component ═══════════ */
function AdditionalCommentsSection({ storageKey = 'evegah_retain_doc_comments' }: { storageKey?: string }) {
  const [comments, setComments] = useState('');

  useEffect(() => {
    setComments(localStorage.getItem(storageKey) || '');
  }, [storageKey]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setComments(e.target.value);
    try { localStorage.setItem(storageKey, e.target.value); } catch (_) {}
  };

  return (
    <div style={{ marginTop: '12px' }}>
      <textarea
        value={comments}
        onChange={handleChange}
        placeholder="Enter any additional operational notes, customer special requests, or condition remarks..."
        style={{
          width: '100%',
          height: '80px',
          padding: '10px 14px',
          borderRadius: '8px',
          border: '1.5px solid #CBD5E1',
          fontSize: '12.5px',
          fontFamily: 'inherit',
          outline: 'none',
          resize: 'vertical',
          boxSizing: 'border-box'
        }}
      />
    </div>
  );
}

export default function RetainRiderDocumentsPage() {
  const [photoMap, setPhotoMap] = useState<Record<string, string>>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved: Record<string, string> = {};
        VEHICLE_PHOTOS.forEach(p => {
          const val = localStorage.getItem(`evegah_retain_veh_${p.label}`);
          if (val) saved[p.label] = val;
        });
        return saved;
      } catch (_) {}
    }
    return {};
  });

  const [activeCameraSlot, setActiveCameraSlot] = useState<{ id: string; title: string } | null>(null);

  const [rider] = useState<any>(() => {
    if (typeof window !== 'undefined') {
      try {
        return JSON.parse(localStorage.getItem('evegah_retain_rider') || '{}');
      } catch (_) {}
    }
    return {};
  });

  const riderName = rider?.name || rider?.fullName || 'Returning Rider';
  const riderId = rider?.id || rider?.riderId || '—';
  const riderPhone = rider?.phone || rider?.mobile || '';
  const initials = riderName.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase() || 'RR';

  const [kycDocsList, setKycDocsList] = useState<{ name: string; note: string; url: string; kind: string; status: string }[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{ name: string; url: string } | null>(null);
  const [otherDocData, setOtherDocData] = useState<string>(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('evegah_retain_doc_other') || '';
    return '';
  });
  const [otherDocName, setOtherDocName] = useState<string>(() => {
    if (typeof window !== 'undefined') return localStorage.getItem('evegah_retain_doc_other_name') || '';
    return '';
  });

  useEffect(() => {
    if (!riderPhone && (!riderId || riderId === '—') && !riderName) return;
    const qs = new URLSearchParams();
    if (riderPhone) qs.set('mobile', riderPhone);
    if (riderId && riderId !== '—') qs.set('id', riderId);
    if (riderName && riderName !== 'Returning Rider') qs.set('name', riderName);
    qs.set('forceRefresh', 'true');

    setLoadingDocs(true);
    api.get(`/renters/documents?${qs.toString()}`)
      .then((res: any) => {
        const data = res?.data || res || {};
        const flat: any[] = [];
        if (Array.isArray(data.folders)) {
          data.folders.forEach((f: any) => {
            if (Array.isArray(f.documents)) {
              f.documents.forEach((d: any) => flat.push({ ...d, folder_name: f.folder_name }));
            }
          });
        }
        if (Array.isArray(data.documents)) {
          flat.push(...data.documents);
        }
        const uniqueMap = new Map<string, any>();
        flat.forEach((d: any) => {
          const rawUrl = String(d.file_path || d.url || d.file_url || '');
          if (!rawUrl) return;
          const fullUrl = rawUrl.startsWith('http') || rawUrl.startsWith('data:')
            ? rawUrl
            : `${getBaseUrl().replace(/\/api$/, '')}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
          const key = `${d.doc_name || d.file_name || d.kind || 'doc'}|${fullUrl.slice(-60)}`;
          if (!uniqueMap.has(key)) {
            uniqueMap.set(key, {
              name: d.doc_name || d.file_name || d.title || d.kind || 'KYC Document',
              note: d.ocr_number ? `${d.type || d.folder_name || 'Verified'} • ${d.ocr_number}` : (d.type || d.folder_name || d.kind || 'Verified Document'),
              url: fullUrl,
              kind: d.type || d.kind || '',
              status: d.status || 'Verified',
            });
          }
        });
        setKycDocsList(Array.from(uniqueMap.values()));
      })
      .catch(() => {
        setKycDocsList([]);
      })
      .finally(() => setLoadingDocs(false));
  }, [riderPhone, riderId, riderName]);

  const handleOtherDocUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      setOtherDocData(result);
      setOtherDocName(file.name);
      try {
        localStorage.setItem('evegah_retain_doc_other', result);
        localStorage.setItem('evegah_retain_doc_other_name', file.name);
      } catch (_) {}
    };
    reader.readAsDataURL(file);
  };

  const handleCapturePhoto = (base64: string) => {
    if (!activeCameraSlot) return;
    const key = activeCameraSlot.id;
    setPhotoMap(prev => ({ ...prev, [key]: base64 }));
    if (typeof window !== 'undefined') {
      localStorage.setItem(`evegah_retain_veh_${key}`, base64);
    }
    setActiveCameraSlot(null);
  };

  const handleRemovePhoto = (label: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPhotoMap(prev => {
      const copy = { ...prev };
      delete copy[label];
      return copy;
    });
    if (typeof window !== 'undefined') {
      localStorage.removeItem(`evegah_retain_veh_${label}`);
    }
  };

  const uploadedCount = Object.keys(photoMap).length;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="nr-shell">
        <Sidebar activePath="/retain-rider" />
        <div className="nr-main">
          <TopBar title="Retain Rider - Documents" subtitle="Upload or verify rider and vehicle documents" />
          <div className="nr-page">
            <div className="nr-bc">
              <Link href="/">Home</Link><span className="nr-bc-sep">›</span><a href="#">Rides / Rentals</a><span className="nr-bc-sep">›</span><span className="nr-bc-cur">Retain Ride Registration</span>
            </div>
            <div className="nr-title-row">
              <div><h1 className="nr-h1">Retain Ride Registration</h1><p className="nr-sub">Search and select an existing rider to create a new ride</p></div>
              <button className="nr-back-btn"><ILeft /> Back to Rides</button>
            </div>
            <div className="nr-stepper">
              {STEPS.map((s, i) => (
                <div key={s.n} className="nr-step-wrap">
                  <div className="nr-step">
                    <div className={`nr-step-num ${s.state}`}>{s.state === 'done' ? <ICheck s={13} /> : s.n}</div>
                    <div><div className={`nr-step-label ${s.state === 'pend' ? 'pend' : ''}`}>{s.label}</div><div className={`nr-step-stat ${s.state}-s`}>{s.stat}</div></div>
                  </div>
                  {i < STEPS.length - 1 && <div className={`nr-step-line ${s.state === 'done' ? 'done-l' : ''}`} />}
                </div>
              ))}
            </div>
            <div className="nr-layout">
              <div>
                <div className="nr-card">
                  <div className="nr-card-body">
                    <h2 style={{ fontSize: 18, fontWeight: 700, color: '#111827', margin: '0 0 4px' }}>Documents</h2>
                    <p style={{ fontSize: 13, color: '#6B7280', margin: '0 0 18px' }}>KYC documents are already on file. Add new vehicle photos if needed.</p>
                    <div className="rr-kyc-section" style={kycDocsList.length === 0 && !loadingDocs ? { background: '#FFFBEB', borderColor: '#FDE68A' } : undefined}>
                      <div className="rr-kyc-ic-wrap" style={kycDocsList.length === 0 && !loadingDocs ? { background: '#D97706' } : undefined}><IShield /></div>
                      <div>
                        <div className="rr-kyc-title" style={kycDocsList.length === 0 && !loadingDocs ? { color: '#92400E' } : undefined}>
                          {loadingDocs
                            ? 'Loading Documents on File...'
                            : kycDocsList.length > 0
                            ? 'KYC Documents Verified — On File'
                            : 'No Previously Uploaded KYC Documents Found'}
                        </div>
                        <div className="rr-kyc-sub" style={kycDocsList.length === 0 && !loadingDocs ? { color: '#B45309' } : undefined}>
                          {loadingDocs
                            ? `Checking stored documents for ${riderName}...`
                            : kycDocsList.length > 0
                            ? `Showing only available uploaded documents for ${riderName}.`
                            : `No stored documents were returned for ${riderName}. You can still capture vehicle photos or attach optional documents below.`}
                        </div>
                        <div className="rr-kyc-meta-row">
                          <div className="rr-kyc-meta"><ICal /> Live Backend Records</div>
                          <span className="rr-kyc-detail-badge" style={kycDocsList.length === 0 && !loadingDocs ? { background: '#FEF3C7', color: '#B45309' } : undefined}>
                            <ICheck s={11} /> {kycDocsList.length} Document{kycDocsList.length === 1 ? '' : 's'} on File
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="rr-sec-hdr"><IFile /> Available KYC Documents</div>
                    <div className="rr-sec-sub">Only previously uploaded documents from the rider&apos;s registration are shown</div>
                    <div style={{ marginBottom: 24 }}>
                      {loadingDocs ? (
                        <div style={{ padding: '18px 16px', borderRadius: 10, border: '1px solid #E2E8F0', background: '#F8FAFC', fontSize: 13, color: '#64748B', textAlign: 'center' }}>
                          Loading uploaded documents...
                        </div>
                      ) : kycDocsList.length === 0 ? (
                        <div style={{ padding: '20px 16px', borderRadius: 10, border: '1.5px dashed #CBD5E1', background: '#F8FAFC', fontSize: 13, color: '#64748B', textAlign: 'center' }}>
                          No previously uploaded KYC documents found for this rider.
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
                          {kycDocsList.map((d, idx) => {
                            const isPdf = d.url.toLowerCase().includes('.pdf') || d.url.startsWith('data:application/pdf');
                            return (
                              <div
                                key={`${d.name}-${idx}`}
                                style={{
                                  border: '1.5px solid #E2E8F0',
                                  borderRadius: 12,
                                  overflow: 'hidden',
                                  background: '#FFFFFF',
                                  display: 'flex',
                                  flexDirection: 'column',
                                }}
                              >
                                <div
                                  onClick={() => setPreviewDoc({ name: d.name, url: d.url })}
                                  style={{
                                    height: 128,
                                    background: '#F8FAFC',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    overflow: 'hidden',
                                    borderBottom: '1px solid #F1F5F9',
                                  }}
                                >
                                  {isPdf ? (
                                    <div style={{ textAlign: 'center', color: '#2A195C' }}>
                                      <IFile />
                                      <div style={{ fontSize: 11, fontWeight: 700, marginTop: 4 }}>PDF Document</div>
                                    </div>
                                  ) : (
                                    <img
                                      src={d.url}
                                      alt={d.name}
                                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    />
                                  )}
                                </div>
                                <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#111827', lineHeight: 1.3 }}>{d.name}</div>
                                  <div style={{ fontSize: 11, color: '#64748B', flex: 1 }}>{d.note}</div>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                                    <span className="rr-status-badge rr-status-ok" style={{ padding: '2px 8px', fontSize: 10.5 }}>
                                      <ICheck s={10} /> {d.status || 'Verified'}
                                    </span>
                                    <button
                                      type="button"
                                      className="rr-view-btn"
                                      style={{ padding: '4px 10px', fontSize: 11.5 }}
                                      onClick={() => setPreviewDoc({ name: d.name, url: d.url })}
                                    >
                                      <IEye /> View
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <div className="rr-sec-hdr"><ICar /> Vehicle Photos</div>
                    <div className="rr-sec-sub">Upload current vehicle images for this ride ({uploadedCount} of 6 uploaded)</div>
                    <div className="rr-photo-grid">
                      {VEHICLE_PHOTOS.map((p) => {
                        const imgData = photoMap[p.label];
                        return (
                          <div
                            key={p.label}
                            className={`rr-photo-box ${imgData ? 'uploaded' : ''}`}
                            onClick={() => setActiveCameraSlot({ id: p.label, title: `Vehicle ${p.label}` })}
                            style={{
                              position: 'relative',
                              overflow: 'hidden',
                              border: imgData ? '2px solid #22C55E' : '1.5px dashed #C7D2FE',
                              background: imgData ? '#F0FDF4' : '#F5F3FF',
                              padding: 0,
                            }}
                          >
                            {imgData ? (
                              <>
                                <img
                                  src={imgData}
                                  alt={p.label}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                                <div
                                  style={{
                                    position: 'absolute',
                                    bottom: 0,
                                    left: 0,
                                    right: 0,
                                    background: 'rgba(15,23,42,0.8)',
                                    color: '#fff',
                                    fontSize: 10,
                                    fontWeight: 700,
                                    textAlign: 'center',
                                    padding: '3px 4px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                  }}
                                >
                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    ✓ {p.label}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => handleRemovePhoto(p.label, e)}
                                    style={{
                                      background: '#EF4444',
                                      color: '#fff',
                                      border: 'none',
                                      borderRadius: 4,
                                      padding: '1px 5px',
                                      fontSize: 9,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    ✕
                                  </button>
                                </div>
                              </>
                            ) : (
                              <>
                                <ICamera />
                                <div className="rr-photo-label">{p.label}</div>
                                <div style={{ fontSize: 10.5, color: '#2A195C', fontWeight: 700 }}>Tap Camera</div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Optional Other Documents Section */}
                    <div style={{ marginTop: 24, padding: 14, borderRadius: 12, border: '1.5px dashed #CBD5E1', background: '#F8FAFC' }}>
                      <div className="rr-sec-hdr">📄 Other Documents <span style={{ fontSize: 11, fontWeight: 600, color: '#64748B', marginLeft: 6 }}>(Optional)</span></div>
                      <div className="rr-sec-sub">Upload any additional supporting document if needed. This field is optional and can be skipped.</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          onChange={handleOtherDocUpload}
                          style={{ fontSize: 12 }}
                        />
                        {otherDocData && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: '#16A34A' }}>✓ {otherDocName || 'Uploaded'}</span>
                            <button
                              type="button"
                              className="rr-view-btn"
                              onClick={() => setPreviewDoc({ name: otherDocName || 'Other Document', url: otherDocData })}
                            >
                              <IEye /> Preview
                            </button>
                            <button
                              type="button"
                              className="rr-view-btn"
                              onClick={() => {
                                setOtherDocData('');
                                setOtherDocName('');
                                localStorage.removeItem('evegah_retain_doc_other');
                                localStorage.removeItem('evegah_retain_doc_other_name');
                              }}
                              style={{ color: '#DC2626', borderColor: '#FCA5A5' }}
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Rider Signature Section */}
                    <div style={{ marginTop: 28 }}>
                      <div className="rr-sec-hdr">✍️ Rider Signature</div>
                      <div className="rr-sec-sub">Capture customer digital signature to confirm terms and vehicle condition</div>
                      <SignaturePad storageKey="evegah_retain_doc_signature" />
                    </div>

                    {/* Additional Comments Section */}
                    <div style={{ marginTop: 24 }}>
                      <div className="rr-sec-hdr">📝 Additional Comments / Special Notes</div>
                      <div className="rr-sec-sub">Record any special notes, condition remarks, or rider instructions</div>
                      <AdditionalCommentsSection storageKey="evegah_retain_doc_comments" />
                    </div>
                  </div>
                </div>
                <div className="nr-footer-card">
                  <Link href="/retain-rider/payment" style={{ textDecoration: 'none' }}><button className="nr-prev-btn"><ILeft /> Previous</button></Link>
                  <Link href="/retain-rider/review" style={{ textDecoration: 'none' }}><button className="nr-continue-btn">Save &amp; Continue <IArr s={12} /></button></Link>
                </div>
              </div>
              <div className="nr-rp">
                <div className="nr-rp-card">
                  <div className="nr-rp-hdr"><div style={{ color: '#2A195C', display: 'flex' }}><IUser /></div><div className="nr-rp-title">Rider Info</div></div>
                  <div className="nr-rp-body">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, paddingBottom: 10, borderBottom: '1px solid #F3F4F6' }}>
                      <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'linear-gradient(135deg,#2A195C,#2A195C)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 800, color: '#fff' }}>{initials}</div>
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: '#111827' }}>{riderName}</div>
                        <div style={{ fontSize: 12, color: '#6B7280' }}>{riderId}</div>
                      </div>
                    </div>
                    {[
                      { l: 'Mobile', v: riderPhone ? `+91 ${riderPhone}` : '—' },
                      { l: 'Documents Found', v: <span style={{ background: kycDocsList.length > 0 ? '#DCFCE7' : '#FEF3C7', color: kycDocsList.length > 0 ? '#16A34A' : '#B45309', borderRadius: 5, fontSize: 11, fontWeight: 700, padding: '2px 8px' }}>{kycDocsList.length} on file</span> },
                    ].map(r => (
                      <div key={r.l} className="nr-rp-row"><span className="nr-rp-label">{r.l}</span><span className="nr-rp-val">{r.v}</span></div>
                    ))}
                  </div>
                </div>
                <div className="nr-rp-card">
                  <div className="nr-rp-hdr"><div style={{ color: '#2A195C', display: 'flex' }}><IFile /></div><div className="nr-rp-title">Available Documents</div></div>
                  <div style={{ padding: '8px 0' }}>
                    {kycDocsList.map((doc, idx) => (
                      <div key={`${doc.name}-${idx}`} className="nr-checklist-row">
                        <div className="nr-cl-check"><ICheck s={11} /></div>
                        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc.name}</span>
                      </div>
                    ))}
                    <div className="nr-checklist-row">
                      <div className="nr-cl-check" style={uploadedCount === 0 ? { background: '#F1F5F9', color: '#94A3B8' } : undefined}><ICheck s={11} /></div>
                      <span style={{ flex: 1 }}>Vehicle Images</span>
                      <span style={{ fontSize: 11, color: uploadedCount > 0 ? '#16A34A' : '#94A3B8', fontWeight: 700 }}>{uploadedCount}/6</span>
                    </div>
                  </div>
                </div>
                <div className="nr-rp-card">
                  <div className="nr-rp-hdr"><div style={{ color: '#2A195C', display: 'flex' }}><IUser /></div><div className="nr-rp-title">Need Help?</div></div>
                  <div className="nr-help-body"><div className="nr-help-sub">Facing issues with document upload?</div><button className="nr-help-btn">Contact Support</button></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Live Camera & File Upload Modal */}
      {activeCameraSlot && (
        <CameraCaptureModal
          isOpen={true}
          title={activeCameraSlot.title}
          instruction="Position the vehicle angle clearly inside the frame and snap, or pick a photo from files."
          onCapture={handleCapturePhoto}
          onClose={() => setActiveCameraSlot(null)}
        />
      )}
      {previewDoc && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.72)', zIndex: 1200,
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
          }}
          onClick={() => setPreviewDoc(null)}
        >
          <div
            style={{
              background: '#fff', borderRadius: 16, maxWidth: 680, width: '100%', padding: 20,
              boxShadow: '0 20px 50px rgba(0,0,0,0.3)', maxHeight: '90vh', display: 'flex', flexDirection: 'column', gap: 12
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #E2E8F0', paddingBottom: 10 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#0F172A' }}>{previewDoc.name}</div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                style={{ border: 'none', background: '#F1F5F9', borderRadius: 8, padding: '6px 12px', fontWeight: 700, cursor: 'pointer' }}
              >
                ✕ Close
              </button>
            </div>
            {previewDoc.url ? (
              <div style={{ overflow: 'auto', textAlign: 'center', maxHeight: '70vh' }}>
                {previewDoc.url.toLowerCase().includes('.pdf') || previewDoc.url.startsWith('data:application/pdf') ? (
                  <iframe src={previewDoc.url} title={previewDoc.name} style={{ width: '100%', height: '65vh', border: 'none', borderRadius: 8 }} />
                ) : (
                  <img src={previewDoc.url} alt={previewDoc.name} style={{ maxWidth: '100%', maxHeight: '65vh', borderRadius: 8, objectFit: 'contain' }} />
                )}
                <div style={{ marginTop: 12 }}>
                  <a
                    href={previewDoc.url}
                    target="_blank"
                    rel="noreferrer"
                    download={previewDoc.name}
                    style={{
                      display: 'inline-block', padding: '8px 16px', background: '#2A195C', color: '#fff',
                      borderRadius: 8, fontSize: 12.5, fontWeight: 700, textDecoration: 'none'
                    }}
                  >
                    Open / Download Document
                  </a>
                </div>
              </div>
            ) : (
              <div style={{ padding: 32, textAlign: 'center', color: '#64748B', fontSize: 13 }}>
                KYC status is verified on file, but no previewable document image/PDF URL is attached to this record yet.
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
