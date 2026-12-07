import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Loader2, Lock, Moon, ShieldCheck, Sun, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { extractApiError } from '@/services/api';
import { BrandLogo } from '@/components/common/BrandLogo';
import { GoogleSignInButton } from '@/components/common/GoogleSignInButton';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type PortalMode = 'provider' | 'admin';

export function LoginPage() {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);

  const initialPortal: PortalMode =
    searchParams.get('portal') === 'admin' ? 'admin' : 'provider';
  const [portal, setPortal] = useState<PortalMode>(initialPortal);

  useEffect(() => {
    const param = searchParams.get('portal');
    if (param === 'admin' || param === 'provider') {
      setPortal(param);
    }
  }, [searchParams]);

  const selectPortal = (next: PortalMode) => {
    setPortal(next);
    setSearchParams({ portal: next }, { replace: true });
  };

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const user = await login(values);
      // Backend role is authoritative; always route to the user's real role dashboard
      if (user.role !== portal) {
        toast.info(
          `Signed in as ${user.role === 'admin' ? 'Administrator' : 'Service Provider'}. Redirecting to your ${
            user.role === 'admin' ? 'Admin' : 'Provider'
          } Dashboard.`
        );
      } else {
        toast.success(`Welcome back, ${user.name}!`);
      }

      if (user.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate('/provider/dashboard', { replace: true });
      }
    } catch (err) {
      toast.error(extractApiError(err, 'Invalid credentials.'));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 dark:bg-slate-950">
      <div className="mx-auto w-full max-w-md">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <BrandLogo size="lg" onDark={theme === 'dark'} />
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="mt-6 card p-6 sm:p-8">
          {/* Role Dashboard Selector */}
          <div
            role="tablist"
            aria-label="Select dashboard portal"
            className="mb-6 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={portal === 'provider'}
              onClick={() => selectPortal('provider')}
              className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition ${
                portal === 'provider'
                  ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-900 dark:text-indigo-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <UserCheck className="h-4 w-4" />
              Provider Portal
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={portal === 'admin'}
              onClick={() => selectPortal('admin')}
              className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition ${
                portal === 'admin'
                  ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-900 dark:text-indigo-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Admin Console
            </button>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {portal === 'admin' ? 'Administrator Sign In' : 'Service Provider Sign In'}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {portal === 'admin'
                ? 'Review applications, verify protected documents, and manage platform analytics.'
                : 'Complete your onboarding steps, upload credentials, and track application status.'}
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
                placeholder={portal === 'admin' ? 'admin@servicehub.example' : 'you@example.com'}
                className="input-field"
              />
              {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  {...register('password')}
                  placeholder="Enter your password"
                  className="input-field pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>}
              <div className="mt-1.5 text-right">
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3">
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing In...
                </>
              ) : portal === 'admin' ? (
                'Sign In to Admin Dashboard'
              ) : (
                'Sign In to Provider Dashboard'
              )}
            </button>
          </form>

          {portal === 'provider' && <GoogleSignInButton />}

          <div className="mt-5 flex items-center justify-center gap-1.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            <Lock className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
            <span>Protected by HttpOnly JWT sessions and server-verified role access.</span>
          </div>

          {portal === 'provider' ? (
            <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-400">
              New service provider?{' '}
              <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
                Create an account
              </Link>
            </p>
          ) : (
            <div className="mt-5 space-y-3">
              {import.meta.env.DEV &&
                import.meta.env.VITE_DEV_SAMPLE_ADMIN_EMAIL &&
                import.meta.env.VITE_DEV_SAMPLE_ADMIN_PASSWORD && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs dark:border-indigo-800 dark:bg-indigo-950/60">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-indigo-900 dark:text-indigo-200">
                          Sample Admin Test Account (Local Dev Only)
                        </p>
                        <p className="mt-0.5 text-indigo-700 dark:text-indigo-300">
                          {import.meta.env.VITE_DEV_SAMPLE_ADMIN_EMAIL}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setValue('email', import.meta.env.VITE_DEV_SAMPLE_ADMIN_EMAIL, {
                            shouldValidate: true,
                          });
                          setValue('password', import.meta.env.VITE_DEV_SAMPLE_ADMIN_PASSWORD, {
                            shouldValidate: true,
                          });
                        }}
                        className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                      >
                        Fill Credentials
                      </button>
                    </div>
                  </div>
                )}
              <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                Administrator accounts are provisioned securely via the backend seed script.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
