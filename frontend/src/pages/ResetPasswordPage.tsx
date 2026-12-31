import { ArrowLeft, KeyRound } from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout';
import { navigate } from '../router';

export function ResetPasswordPage() {
  return (
    <AuthLayout
      title="Password reset unavailable"
      subtitle="No reset link can be issued until an email delivery provider is configured."
      footer={
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="inline-flex items-center gap-1.5 font-display font-bold text-[var(--td-cobalt)] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Sign In</span>
        </button>
      }
    >
      <div className="space-y-4 text-center">
        <KeyRound className="h-8 w-8 mx-auto text-[var(--td-cobalt)]" aria-hidden="true" />
        <p className="text-sm text-[var(--td-ink-secondary)]">
          Ask your TicketDesk administrator for help. Signed-in users can change their password
          from Settings.
        </p>
      </div>
    </AuthLayout>
  );
}
