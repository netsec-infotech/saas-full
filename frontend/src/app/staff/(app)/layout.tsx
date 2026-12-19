import type { ReactNode } from 'react';
import { StaffShell } from '../_ui/session';

export default function SignedInLayout({ children }: { children: ReactNode }) {
  return <StaffShell>{children}</StaffShell>;
}
