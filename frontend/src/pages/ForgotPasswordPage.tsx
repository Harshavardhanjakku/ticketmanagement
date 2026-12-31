import { ArrowLeft, KeyRound } from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout';
import { navigate } from '../router';

export function ForgotPasswordPage() {
  return (
    <AuthLayout
      title="Password recovery"
      subtitle="Self-service password reset is not configured for this local installation."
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
          Contact your TicketDesk administrator to regain access. If you are signed in, you can
          update your password from Settings.
        </p>
      </div>
    </AuthLayout>
  );
}
