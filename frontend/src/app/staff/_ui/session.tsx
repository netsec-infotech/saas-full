'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { clearSession, getSession, type StaffUser } from '../_lib/api';
import { flushSwaps } from '../_lib/queue';
import { Icon, useToast } from './ui';

const SessionCtx = createContext<{ user: StaffUser; signOut: () => void } | null>(null);

export function useStaff() {
  const s = useContext(SessionCtx);
  if (!s) throw new Error('useStaff must be used inside the staff app');
  return s;
}

const TABS = [
  { href: '/staff', label: 'Home', icon: 'home', match: (p: string) => p === '/staff' },
  { href: '/staff/rides', label: 'On ride', icon: 'ride', match: (p: string) => /^\/staff\/(rides|ride|new-ride|extend|exchange|return)/.test(p) },
  { href: '/staff/battery', label: 'Batteries', icon: 'battery', match: (p: string) => p.startsWith('/staff/battery') },
  { href: '/staff/vehicles', label: 'Vehicles', icon: 'fleet', match: (p: string) => /^\/staff\/(vehicles|maintenance)/.test(p) },
  { href: '/staff/profile', label: 'Profile', icon: 'user', match: (p: string) => /^\/staff\/(profile|transactions)/.test(p) },
];

/** Signed-in area: redirects to the staff login when there is no session, and shows the bottom navigation. */
export function StaffShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<StaffUser | null>(null);

  useEffect(() => {
    const s = getSession();
    if (!s) router.replace(`/staff/login?next=${encodeURIComponent(pathname)}`);
    else setUser(s.user);
  }, [router, pathname]);

  const toast = useToast();
  useEffect(() => {
    if (!user) return;
    const send = () => flushSwaps().then((n) => { if (n) toast(`${n} offline swap${n > 1 ? 's' : ''} sent.`); });
    send();
    window.addEventListener('online', send);
    return () => window.removeEventListener('online', send);
  }, [user, toast]);

  if (!user) return <div className="app nonav" aria-busy="true" />;

  const signOut = () => {
    clearSession();
    router.replace('/staff/login');
  };

  const hideNav = /^\/staff\/(new-ride|extend|exchange|return|battery\/swap|maintenance\/new)/.test(pathname);
  return (
    <SessionCtx.Provider value={{ user, signOut }}>
      <div className={`app${hideNav ? ' nonav' : ''}`}>{children}</div>
      {hideNav ? null : (
        <nav className="nav" aria-label="Main">
          {TABS.map((t) => (
            <Link key={t.href} href={t.href} className={t.match(pathname) ? 'on' : ''} aria-current={t.match(pathname) ? 'page' : undefined}>
              <span className="pl"><Icon name={t.icon} size={21} /></span>
              {t.label}
            </Link>
          ))}
        </nav>
      )}
    </SessionCtx.Provider>
  );
}
