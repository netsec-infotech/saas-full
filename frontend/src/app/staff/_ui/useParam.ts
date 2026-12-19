'use client';
import { useSearchParams } from 'next/navigation';

/** Read one query-string value (pages using this must be rendered inside <Suspense>). */
export function useParam(name: string): string {
  return useSearchParams().get(name) || '';
}
