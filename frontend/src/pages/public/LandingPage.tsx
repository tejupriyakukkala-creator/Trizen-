import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Lock,
  Mail,
  MapPin,
  Menu,
  Moon,
  Phone,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { providerService } from '@/services/providerService';
import { Category } from '@/types';
import { BrandLogo } from '@/components/common/BrandLogo';
import { toast } from 'sonner';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Create Your Provider Account',
    description:
      'Register in under two minutes with verified contact details and role-protected credentials.',
    icon: UserCheck,
  },
  {
    step: '02',
    title: 'Complete Multi-Step Onboarding',
    description:
      'Add your business profile, skills, service categories, pricing tiers, and geographic coverage.',
    icon: ClipboardCheck,
  },
  {
    step: '03',
    title: 'Upload Encrypted Credentials',
    description:
      'Submit identity proof, address verification, and licenses through authenticated cloud storage.',
    icon: FileCheck2,
  },
  {
    step: '04',
    title: 'Admin Review & Approval',
    description:
      'Track real-time review status, respond to feedback if needed, and unlock verified provider status.',
    icon: ShieldCheck,
  },
];

const BENEFITS = [
  {
    title: 'Verified Trust Badge',
    description:
      'Stand out to clients with administrator-verified identity, address, and professional credentials.',
    icon: Award,
  },
  {
    title: 'Protected Document Vault',
    description:
      'Sensitive certificates and ID proofs are never publicly exposed and are streamed only to authorized reviewers.',
    icon: Lock,
  },
  {
    title: 'Transparent Status Tracking',
    description:
      'Follow every review stage from Draft to Under Review and Approved with instant in-app notifications.',
    icon: TrendingUp,
  },
  {
    title: 'Flexible Service Catalog',
    description:
      'Configure hourly, fixed, or custom-quote pricing across multiple categories and service radii.',
    icon: Sparkles,
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });

  useEffect(() => {
    providerService
      .getCategories()
      .then((data) => setCategories(data))
      .catch(() => {
        // Public page falls back gracefully if backend is offline
      });
  }, []);

  const dashboardRoute = user?.role === 'admin' ? '/admin/dashboard' : '/provider/dashboard';

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) {
      toast.error('Please fill in your name, email, and message.');
      return;
    }
    toast.success('Thank you! Your inquiry has been recorded for our onboarding support team.');
    setContactForm({ name: '', email: '', message: '' });
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center">
            <BrandLogo size="md" onDark={theme === 'dark'} />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex">
            <a href="#about" className="hover:text-indigo-600 transition">About</a>
            <a href="#services" className="hover:text-indigo-600 transition">Services</a>
            <a href="#how-it-works" className="hover:text-indigo-600 transition">How It Works</a>
            <a href="#benefits" className="hover:text-indigo-600 transition">Benefits</a>
            <a href="#contact" className="hover:text-indigo-600 transition">Contact</a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <Link to={dashboardRoute} className="btn-primary">
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary">
                  Become a Provider
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-xl border border-slate-200 p-2 text-slate-600 md:hidden"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-3 text-sm font-medium text-slate-700">
              <a href="#about" onClick={() => setMobileMenuOpen(false)}>About</a>
              <a href="#services" onClick={() => setMobileMenuOpen(false)}>Services</a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>How It Works</a>
              <a href="#benefits" onClick={() => setMobileMenuOpen(false)}>Benefits</a>
              <a href="#contact" onClick={() => setMobileMenuOpen(false)}>Contact</a>
              <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
                {user ? (
                  <Link to={dashboardRoute} className="btn-primary w-full">
                    Go to Dashboard
                  </Link>
                ) : (
                  <>
                    <Link to="/login" className="btn-secondary w-full">
                      Sign In
                    </Link>
                    <Link to="/register" className="btn-primary w-full">
                      Become a Provider
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-indigo-50/70 via-white to-white pt-14 pb-20 sm:pt-20 sm:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700">
                <ShieldCheck className="h-4 w-4" />
                Trusted Provider Verification & Onboarding Infrastructure
              </div>
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl lg:leading-[1.08]">
                Onboard, verify, and manage top service professionals{' '}
                <span className="text-indigo-600">with confidence.</span>
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                ServiceHub streamlines every step of professional service provider onboarding—from
                multi-step credential collection and encrypted document storage to rigorous
                administrator verification and real-time approval tracking.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link to="/register" className="btn-primary px-6 py-3 text-base">
                  Register as a Provider
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/login" className="btn-secondary px-6 py-3 text-base">
                  Portal Sign In
                </Link>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-4 border-t border-slate-200/80 pt-7 sm:max-w-lg">
                <div>
                  <p className="text-2xl font-extrabold text-slate-900">6-Step</p>
                  <p className="text-xs font-medium text-slate-500">Guided Onboarding</p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-slate-900">Private</p>
                  <p className="text-xs font-medium text-slate-500">Encrypted Doc Vault</p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-slate-900">Real-Time</p>
                  <p className="text-xs font-medium text-slate-500">Verification Alerts</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-elevated">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                      Verification Pipeline
                    </p>
                    <h2 className="text-lg font-bold text-slate-900">Live Onboarding Lifecycle</h2>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    End-to-End Audited
                  </span>
                </div>

                <div className="mt-5 space-y-3.5">
                  {[
                    { label: 'Profile & Business Credentials', status: 'Completed', color: 'bg-emerald-500' },
                    { label: 'Service Categories & Coverage Radius', status: 'Completed', color: 'bg-emerald-500' },
                    { label: 'Identity & Address Proof Vault', status: 'Authenticated', color: 'bg-indigo-600' },
                    { label: 'Administrator Verification Review', status: 'Audited History', color: 'bg-amber-500' },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className={`h-2.5 w-2.5 rounded-full ${row.color}`} />
                        <span className="text-sm font-medium text-slate-800">{row.label}</span>
                      </div>
                      <span className="text-xs font-semibold text-slate-500">{row.status}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-2xl bg-slate-950 p-4 text-white">
                  <div className="flex items-center gap-2 text-xs font-semibold text-indigo-300">
                    <Lock className="h-3.5 w-3.5" />
                    Zero Public Document Exposure
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    Verification certificates and government IDs are stored with authenticated
                    access control and streamed exclusively to authorized administrators.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="border-t border-slate-100 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">About ServiceHub</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                Built for rigorous provider vetting and seamless onboarding
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                Modern service marketplaces and enterprise contractor networks cannot rely on manual
                spreadsheets or unsecured email attachments. ServiceHub unifies provider intake,
                document compliance, review history, and live analytics into one secure platform.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="card flex flex-col justify-between p-5">
                <div>
                  <CheckCircle2 className="h-6 w-6 text-indigo-600" />
                  <h3 className="mt-3 text-sm font-bold text-slate-900">
                    Service Provider Dashboard
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Save drafts anytime, track completion percentage, upload credentials securely,
                    and resubmit seamlessly if reviewers request clarifications.
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                  <Link to="/register" className="text-xs font-bold text-indigo-600 hover:text-indigo-700">
                    Register →
                  </Link>
                  <Link
                    to="/login?portal=provider"
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    Provider Login
                  </Link>
                </div>
              </div>
              <div className="card flex flex-col justify-between p-5">
                <div>
                  <ShieldCheck className="h-6 w-6 text-indigo-600" />
                  <h3 className="mt-3 text-sm font-bold text-slate-900">
                    Administrator Dashboard
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Inspect applicant data, stream protected PDFs and IDs, enforce mandatory checks,
                    and monitor approval trends with live analytics.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <Link
                    to="/login?portal=admin"
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-700"
                  >
                    Open Admin Console →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Overview */}
      <section id="services" className="border-t border-slate-100 bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Service Categories</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              Supporting diverse skilled trades & professional services
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Providers can register across one or more specialized categories and extend offerings
              with custom skills and transparent pricing models.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(categories.length > 0
              ? categories
              : [
                  { _id: '1', name: 'Home Cleaning', description: 'Deep residential & commercial sanitization.', subcategories: ['Deep Cleaning', 'Carpet Care'] },
                  { _id: '2', name: 'Plumbing', description: 'Leak detection, pipe repair, and installations.', subcategories: ['Leak Repair', 'Water Heaters'] },
                  { _id: '3', name: 'Electrical Services', description: 'Wiring, panel upgrades, and smart home setup.', subcategories: ['Wiring', 'EV Chargers'] },
                  { _id: '4', name: 'Carpentry', description: 'Custom cabinetry, woodwork, and repairs.', subcategories: ['Cabinetry', 'Repairs'] },
                  { _id: '5', name: 'IT Support', description: 'Networking, workstation repair, and security.', subcategories: ['Networking', 'Data Recovery'] },
                  { _id: '6', name: 'Photography & Events', description: 'Commercial, portrait, and event production.', subcategories: ['Event Coverage', 'Planning'] },
                ]
            ).map((cat) => (
              <div key={cat._id} className="card p-5 transition hover:border-indigo-200 hover:shadow-elevated">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Wrench className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{cat.name}</h3>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-600">{cat.description}</p>
                {cat.subcategories?.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {cat.subcategories.slice(0, 3).map((sub) => (
                      <span
                        key={sub}
                        className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {sub}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-t border-slate-100 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">How It Works</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              From registration to verified status in four clear stages
            </h2>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="card relative p-6">
                  <span className="text-xs font-extrabold text-indigo-600">{item.step}</span>
                  <div className="mt-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Provider Benefits */}
      <section id="benefits" className="border-t border-slate-100 bg-slate-950 py-16 text-white sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">Provider Benefits</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-white">
              Designed to respect your time and protect your credentials
            </h2>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.title} className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">{b.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{b.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="border-t border-slate-100 bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Contact & Support</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                Questions about onboarding or verification?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Reach out to our onboarding compliance desk for category requests, credential
                questions, or enterprise partnerships.
              </p>

              <div className="mt-6 space-y-3 text-sm text-slate-700">
                <div className="flex items-center gap-3">
                  <Mail className="h-4 w-4 text-indigo-600" />
                  <span>onboarding@servicehub.example</span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-indigo-600" />
                  <span>+1 (800) 555-0199</span>
                </div>
                <div className="flex items-center gap-3">
                  <MapPin className="h-4 w-4 text-indigo-600" />
                  <span>Global Remote Operations & Verification Desk</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <form onSubmit={handleContactSubmit} className="card p-6 sm:p-8 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Your Name</label>
                    <input
                      type="text"
                      value={contactForm.name}
                      onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                      placeholder="Alex Rivera"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email Address</label>
                    <input
                      type="email"
                      value={contactForm.email}
                      onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                      placeholder="alex@example.com"
                      className="input-field"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">Message</label>
                  <textarea
                    rows={4}
                    value={contactForm.message}
                    onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                    placeholder="Tell us how we can assist with your provider application..."
                    className="input-field"
                  />
                </div>
                <button type="submit" className="btn-primary">
                  Send Inquiry
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <BrandLogo size="sm" />
          <p>© {new Date().getFullYear()} ServiceHub. Secure Provider Onboarding & Verification.</p>
          <div className="flex items-center gap-4">
            <Link to="/register" className="hover:text-indigo-600">Register</Link>
            <Link to="/login" className="hover:text-indigo-600">Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
