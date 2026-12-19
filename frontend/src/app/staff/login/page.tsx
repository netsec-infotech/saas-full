'use client';
/* eslint-disable @next/next/no-img-element */
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { api, getSession, saveSession, type StaffUser } from '../_lib/api';
import { Field, Icon } from '../_ui/ui';

type LoginRes = { token?: string; evegahRole?: string; user?: StaffUser & { zone?: string } };

export default function StaffLogin() {
  const router = useRouter();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const nextPath = () => {
    const n = new URLSearchParams(window.location.search).get('next') || '/staff';
    return n.startsWith('/staff') ? n : '/staff';
  };

  useEffect(() => {
    if (getSession()) router.replace(nextPath());
    if (new URLSearchParams(window.location.search).get('expired')) setNotice('Your session ended. Please sign in again.');
  }, [router]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!id.trim() || !pw) return setError('Enter your email or mobile number and password.');
    setBusy(true);
    setError('');
    try {
      const res = await api.post<LoginRes>('/users/login', { email: id.trim(), password: pw });
      if (!res.token || !res.user) throw new Error('Sign-in failed. Please try again.');
      saveSession(res.token, {
        id: res.user.id, name: res.user.name, email: res.user.email, role: res.user.role,
        zone: res.user.zone || '', mobile: res.user.mobile, evegahRole: res.evegahRole || res.user.evegahRole,
      });
      router.replace(nextPath());
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="app nonav">
      <header className="cluster" >
        <div className="topbar">
          <img src="/staff-assets/evegah-logo.png" alt="Evegah" style={{ height: 26, filter: 'brightness(0) invert(1)' }} />
          <span className="pill" style={{ marginLeft: 'auto' }}>Staff</span>
        </div>
        <h1 className="d1" style={{ marginTop: 22 }}>Staff sign in</h1>
        <p className="c2 sm" style={{ margin: '8px 0 0' }}>Sign in with the account your zone admin created for you.</p>
        <div className="thimg lg" style={{ marginTop: 16 }}>
          <img src="/staff-assets/mink.png" alt="" />
        </div>
      </header>

      <form className="pad" style={{ marginTop: 22 }} onSubmit={submit} noValidate>
        {notice ? <div className="bn wn" style={{ marginBottom: 14 }}>{notice}</div> : null}
        <Field label="Email or mobile number">
          <input value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" inputMode="email" placeholder="name@company.com or 98XXXXXXXX" />
        </Field>
        <Field label="Password" error={error || undefined}>
          <div style={{ position: 'relative' }}>
            <input type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" style={{ paddingRight: 70 }} />
            <button type="button" onClick={() => setShow((s) => !s)} style={{ position: 'absolute', right: 14, top: 15, fontSize: 13, fontWeight: 700, color: 'var(--pri)' }}>
              {show ? 'Hide' : 'Show'}
            </button>
          </div>
        </Field>
        <button className="btn" disabled={busy} style={{ marginTop: 8 }}>
          {busy ? 'Signing in…' : <>Sign in <Icon name="right" size={20} /></>}
        </button>
        <p className="xs c3" style={{ textAlign: 'center', marginTop: 16 }}>Forgot your password? Ask your zone admin to reset it.</p>
      </form>
    </div>
  );
}
