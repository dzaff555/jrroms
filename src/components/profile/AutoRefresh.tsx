'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getLastCompletedAttendanceDate } from '@/lib/attendance/stats';
import { clearCachedRequests } from '@/lib/client-request-cache';

const REFRESH_INTERVAL_MS = 30_000;
export const AUTO_REFRESH_EVENT = 'app:auto-refresh';

type UserRole = 'USER' | 'ADMIN' | 'DEVELOPER' | 'INACTIVE';

function getRoleDestination(role: UserRole, pathname: string) {
  const isChatRoute = ['/chat', '/admin/chat', '/developer/chat'].includes(pathname);
  if (isChatRoute) {
    return role === 'ADMIN' ? '/admin/chat' : role === 'DEVELOPER' ? '/developer/chat' : '/chat';
  }

  return role === 'ADMIN'
    ? '/admin/dashboard'
    : role === 'DEVELOPER'
      ? '/developer/tasks'
      : role === 'INACTIVE'
        ? '/chat'
        : '/dashboard';
}

function isRoleRouteMismatch(role: UserRole, pathname: string) {
  if (pathname === '/chat') return role !== 'USER' && role !== 'INACTIVE';
  if (pathname === '/admin/chat') return role !== 'ADMIN';
  if (pathname === '/developer/chat') return role !== 'DEVELOPER';

  if (role === 'INACTIVE') {
    return pathname !== '/information' && !pathname.startsWith('/staff');
  }
  const isAdminRoute = pathname.startsWith('/admin');
  const isDeveloperRoute = pathname.startsWith('/developer');
  const isDashboardRoute = pathname === '/dashboard';
  return isAdminRoute
    ? role !== 'ADMIN'
    : isDeveloperRoute
      ? role !== 'DEVELOPER'
      : isDashboardRoute
        ? role !== 'USER'
        : role === 'ADMIN';
}

export function AutoRefresh() {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    let currentVersion: string | null = null;
    let lastCompletedAttendanceDate = getLastCompletedAttendanceDate();
    let isChecking = false;

    const refreshAllData = () => {
      clearCachedRequests();
      router.refresh();
      window.dispatchEvent(new Event(AUTO_REFRESH_EVENT));
    };

    const checkForChanges = async (forceRefresh = false) => {
      if (document.visibilityState !== 'visible' || isChecking) return;
      isChecking = true;

      try {
        const completedDate = getLastCompletedAttendanceDate();
        const attendanceWindowClosed = completedDate !== lastCompletedAttendanceDate;
        if (attendanceWindowClosed) {
          lastCompletedAttendanceDate = completedDate;
          refreshAllData();
        }

        const response = await fetch('/api/updates', { cache: 'no-store' });
        const result = await response.json();
        if (
          !response.ok ||
          !result.success ||
          typeof result.version !== 'string' ||
          (result.role !== 'USER' && result.role !== 'ADMIN' && result.role !== 'DEVELOPER' && result.role !== 'INACTIVE')
        ) {
          throw new Error(result.error || 'Gagal memeriksa perubahan data.');
        }

        const currentPath = pathnameRef.current;
        const routeRoleMismatch = isRoleRouteMismatch(result.role, currentPath);
        const dataChanged = currentVersion !== null && currentVersion !== result.version;

        if (routeRoleMismatch) {
          clearCachedRequests();
          router.replace(getRoleDestination(result.role, currentPath));
        } else if (!attendanceWindowClosed && (forceRefresh || dataChanged)) {
          refreshAllData();
        }
        lastCompletedAttendanceDate = completedDate;
        currentVersion = result.version;
      } catch (error: unknown) {
        console.error('Failed to check for data changes:', error);
      } finally {
        isChecking = false;
      }
    };

    const intervalId = window.setInterval(() => void checkForChanges(), REFRESH_INTERVAL_MS);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void checkForChanges();
    };
    const handleOnline = () => void checkForChanges(true);
    const handleFocus = () => void checkForChanges();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('focus', handleFocus);
    };
  }, [router]);

  return null;
}

export function useAutoRefresh(callback: () => void) {
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') callbackRef.current();
    };

    window.addEventListener(AUTO_REFRESH_EVENT, refreshWhenVisible);
    return () => window.removeEventListener(AUTO_REFRESH_EVENT, refreshWhenVisible);
  }, []);
}
