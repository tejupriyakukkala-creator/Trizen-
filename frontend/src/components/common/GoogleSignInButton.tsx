import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { extractApiError } from '@/services/api';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function GoogleSignInButton() {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!clientId || clientId.startsWith('your_')) return;

    let active = true;
    const renderGoogleButton = () => {
      if (!active || !window.google?.accounts?.id || !containerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          if (!response.credential) return;
          try {
            const user = await loginWithGoogle(response.credential);
            toast.success(`Welcome, ${user.name}!`);
            navigate(user.role === 'admin' ? '/admin/dashboard' : '/provider/dashboard', {
              replace: true,
            });
          } catch (err) {
            toast.error(extractApiError(err, 'Google sign-in failed.'));
          }
        },
      });
      containerRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        width: '100%',
        text: 'continue_with',
      });
    };

    if (window.google?.accounts?.id) {
      renderGoogleButton();
      return () => {
        active = false;
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = renderGoogleButton;
    document.head.appendChild(script);

    return () => {
      active = false;
    };
  }, [clientId, loginWithGoogle, navigate]);

  if (!clientId || clientId.startsWith('your_')) {
    return null;
  }

  return (
    <div className="mt-4">
      <div className="relative my-4 flex items-center">
        <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
        <span className="mx-3 shrink text-xs text-slate-400">or</span>
        <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
      </div>
      <div ref={containerRef} className="flex justify-center" />
    </div>
  );
}
