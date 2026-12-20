'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';

const PATH_MAP: Record<string, string> = {
  '/super-admin': 'SuperAdminOnly',
  '/vehicles': 'Vehicles',
  '/renters': 'Riders',
  '/battery': 'Battery',
  '/iot-devices': 'IoT Devices',
  '/payment': 'Payments',
  '/reports': 'Reports',
  '/alerts': 'Alerts',
  '/zones': 'Zone Management',
  '/franchise': 'Franchise',
  '/settings': 'Settings',
  '/users': 'Users & Roles',
  '/roles': 'Users & Roles',
  '/maintenance': 'Maintenance',
};

function isJwtExpired(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

let fetchPatched = false;
function ensureAuthFetchPatched() {
  if (fetchPatched || typeof window === 'undefined') return;
  fetchPatched = true;
  const origFetch = window.fetch.bind(window);
  const apiBase = process.env.NEXT_PUBLIC_API_URL || '';

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const isBackendApi =
      urlStr.startsWith('/api/') ||
      urlStr.includes('localhost:5000/api/') ||
      (apiBase && urlStr.startsWith(apiBase));

    if (!isBackendApi || urlStr.includes('/users/login')) {
      return origFetch(input, init);
    }

    const token = localStorage.getItem('evegah_token');
    const zone =
      localStorage.getItem('evegah_user_zone') ||
      localStorage.getItem('evegah_active_zone') ||
      localStorage.getItem('evegah_selected_zone') ||
      '';

    const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (zone && !headers.has('x-user-zone')) {
      headers.set('x-user-zone', zone);
    }
    const res = await origFetch(input, { ...init, headers });
    if (res.status === 401 && window.location.pathname !== '/login' && !window.location.pathname.startsWith('/staff')) {
      localStorage.removeItem('evegah_token');
      window.location.replace('/login');
    }
    return res;
  };
}

export default function RouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    ensureAuthFetchPatched();

    // Exclude login page and the staff app (it has its own sign-in) from guard
    if (pathname === '/login' || pathname === '/staff' || pathname.startsWith('/staff/')) {
      setAuthorized(true);
      return;
    }

    const checkAuth = () => {
      const storedPerms = localStorage.getItem('evegah_user_permissions');
      const role = localStorage.getItem('evegah_role');
      const token = localStorage.getItem('evegah_token');

      // Require both role and a valid, non-expired JWT session token
      if (
        !role ||
        !token ||
        token.startsWith('EVG_TOKEN_') ||
        token.startsWith('mock_') ||
        token === 'admin' ||
        isJwtExpired(token)
      ) {
        localStorage.removeItem('evegah_token');
        router.push('/login');
        return;
      }

      // Super Admin has full rights and bypasses all guard checks
      if (role === 'super_admin') {
        setAuthorized(true);
        return;
      }

      // Non-Super Admin cannot access /super-admin routes
      if (pathname.startsWith('/super-admin')) {
        router.push('/');
        return;
      }

      // Other roles require permissions
      if (!storedPerms) {
        router.push('/login');
        return;
      }

      try {
        const perms = JSON.parse(storedPerms);
        
        // Determine the module required for the current path
        let requiredModule = 'Dashboard'; // default
        
        for (const [pathPrefix, moduleName] of Object.entries(PATH_MAP)) {
          if (pathname.startsWith(pathPrefix)) {
            requiredModule = moduleName;
            break;
          }
        }

        // If the permissions object has this module and access is false, redirect! (Except Dashboard)
        if (requiredModule !== 'Dashboard' && perms[requiredModule] && perms[requiredModule].access === false) {
          console.warn(`Access denied to ${pathname} (Requires ${requiredModule})`);
          router.push('/'); // Redirect back to dashboard if access is denied
          return;
        }

        setAuthorized(true);
      } catch (e) {
        console.error('Error parsing permissions in RouteGuard', e);
        router.push('/login');
      }
    };

    checkAuth();
  }, [pathname, router]);

  // Prevent flashing of unauthorized content
  if (!authorized && pathname !== '/login' && !pathname.startsWith('/staff')) {
    return <div style={{ height: '100vh', width: '100vw', background: '#F8F9FF' }} />;
  }

  return <>{children}</>;
}
