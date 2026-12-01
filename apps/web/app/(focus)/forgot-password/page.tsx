'use client';

import { AuthShell } from '../../../components/auth/auth-shell';
import { ForgotPanel } from '../../../components/auth/auth-panels';

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <ForgotPanel />
    </AuthShell>
  );
}
