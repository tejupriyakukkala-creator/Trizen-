import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '@/services/authService';
import { extractApiError } from '@/services/api';
import { BrandLogo } from '@/components/common/BrandLogo';

const schema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

export function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false);
  const [smtpConfigured, setSmtpConfigured] = useState(true);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: { email: string }) => {
    try {
      const res = await authService.forgotPassword(values.email);
      setSmtpConfigured(res.smtpConfigured);
      if (res.smtpConfigured) {
        toast.success(res.message);
      } else {
        toast.info('SMTP email server is not configured yet in backend/.env.');
      }
      setSubmitted(true);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to process password reset request.'));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 dark:bg-slate-950">
      <div className="mx-auto w-full max-w-md">
        <Link to="/" className="flex items-center justify-center">
          <BrandLogo size="lg" />
        </Link>

        <div className="mt-6 card p-6 sm:p-8">
          {submitted ? (
            <div className="text-center space-y-3">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Check Your Email
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                If an active account exists for that address, a 15-minute password reset link has
                been generated.
              </p>
              {!smtpConfigured && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/50 dark:text-amber-200">
                  <strong>SMTP is not configured:</strong> No real email was dispatched because{' '}
                  <code>SMTP_HOST</code>, <code>SMTP_USER</code>, and <code>SMTP_PASS</code> are not
                  set in <code>backend/.env</code>. Set those variables for live inbox delivery (in
                  local dev, the reset link is printed in the backend server log).
                </div>
              )}
              <Link to="/login" className="btn-primary mt-4 w-full">
                Back to Sign In
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  Forgot Password
                </h1>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Enter your registered email address and we will send password reset instructions.
                </p>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Email Address
                  </label>
                  <input
                    type="email"
                    {...register('email')}
                    placeholder="you@example.com"
                    className="input-field"
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                  )}
                </div>

                <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3">
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Sending...
                    </>
                  ) : (
                    <>
                      <Mail className="h-4 w-4" /> Send Reset Link
                    </>
                  )}
                </button>
              </form>

              <Link
                to="/login"
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
