import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Briefcase,
  CheckCircle2,
  ClipboardEdit,
  Eye,
  FileText,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { StatusBadge } from '@/components/common/StatusBadge';
import { SecureDocumentModal } from '@/components/common/SecureDocumentModal';
import { ErrorState, Skeleton } from '@/components/common/States';
import { providerService } from '@/services/providerService';
import { notificationService } from '@/services/notificationService';
import { extractApiError } from '@/services/api';
import { NotificationItem, ProviderProfileBundle, VerificationDocument } from '@/types';
import { formatDate, formatDocumentType, formatFileSize } from '@/utils/formatters';

const VERIFICATION_STAGES = [
  { key: 'Draft', label: 'Profile & Docs Drafted' },
  { key: 'Pending', label: 'Submitted for Review' },
  { key: 'Under Review', label: 'Admin Verification' },
  { key: 'Approved', label: 'Verified Provider' },
];

function getStageIndex(status: string) {
  if (status === 'Draft') return 0;
  if (status === 'Pending') return 1;
  if (status === 'Under Review') return 2;
  if (status === 'Approved') return 3;
  return 1;
}

export function ProviderDashboardPage() {
  const [bundle, setBundle] = useState<ProviderProfileBundle | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<VerificationDocument | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, notifRes] = await Promise.all([
        providerService.getProfile(),
        notificationService.list({ page: 1, limit: 5 }),
      ]);
      setBundle(profileRes);
      setNotifications(notifRes.items);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load provider dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <PortalLayout
      title="Provider Dashboard"
      subtitle="Track your onboarding progress, verification status, and account updates"
    >
      {loading && (
        <div className="space-y-6">
          <Skeleton className="h-36 w-full" />
          <div className="grid gap-6 md:grid-cols-3">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      )}

      {!loading && error && <ErrorState message={error} onRetry={loadData} />}

      {!loading && !error && bundle && (
        <div className="space-y-6">
          {/* Welcome & Status Banner */}
          <div className="card overflow-hidden">
            <div className="flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                {bundle.provider.profilePhoto?.url ? (
                  <img
                    src={bundle.provider.profilePhoto.url}
                    alt={bundle.user.name}
                    className="h-16 w-16 rounded-2xl object-cover border border-slate-200"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-xl font-extrabold text-indigo-700">
                    {bundle.user.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-xl font-extrabold text-slate-900">
                      Welcome, {bundle.user.name}
                    </h2>
                    <StatusBadge status={bundle.application.status} size="md" />
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {bundle.provider.businessName
                      ? `${bundle.provider.businessName} • ${bundle.provider.professionalTitle || 'Service Provider'}`
                      : 'Complete your onboarding steps to submit your provider profile for verification.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {bundle.application.status === 'Draft' && (
                  <Link to="/provider/onboarding" className="btn-primary">
                    <ClipboardEdit className="h-4 w-4" />
                    Continue Onboarding
                  </Link>
                )}
                {bundle.application.status === 'Rejected' && (
                  <Link to="/provider/onboarding" className="btn-danger">
                    <ClipboardEdit className="h-4 w-4" />
                    Edit & Resubmit Application
                  </Link>
                )}
                {(bundle.application.status === 'Pending' ||
                  bundle.application.status === 'Under Review' ||
                  bundle.application.status === 'Approved') && (
                  <Link to="/provider/profile" className="btn-secondary">
                    View Full Application
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>

            {/* Rejected Alert */}
            {bundle.application.status === 'Rejected' && (
              <div className="border-t border-rose-200 bg-rose-50 px-6 py-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-rose-900">
                      Action Required: Administrator Remarks
                    </p>
                    <p className="mt-1 text-sm text-rose-800">
                      {bundle.application.reviewRemarks ||
                        'Please review your submitted details and verification documents, update any missing items, and resubmit.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Approved Banner */}
            {bundle.application.status === 'Approved' && (
              <div className="border-t border-emerald-200 bg-emerald-50 px-6 py-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-emerald-900">
                      Verified ServiceHub Provider
                    </p>
                    <p className="mt-0.5 text-sm text-emerald-800">
                      Your identity, location, and professional credentials have been approved on{' '}
                      {formatDate(bundle.application.reviewedAt)}.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Metrics & Verification Progress */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Profile Completion */}
            <div className="card p-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Profile Completion
                </span>
                <Sparkles className="h-4 w-4 text-indigo-600" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">
                  {bundle.completion}%
                </span>
                <span className="text-xs text-slate-500">complete</span>
              </div>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all ${
                    bundle.completion >= 100 ? 'bg-emerald-500' : 'bg-indigo-600'
                  }`}
                  style={{ width: `${bundle.completion}%` }}
                />
              </div>
              <p className="mt-3 text-xs text-slate-600">
                {bundle.readiness.isReady
                  ? 'All mandatory fields and required documents are complete.'
                  : `${bundle.readiness.missing.length} mandatory item(s) remaining before submission.`}
              </p>
            </div>

            {/* Verification Progress Stepper */}
            <div className="card p-6 lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Verification Progress
                </span>
                <span className="text-xs text-slate-500">
                  {bundle.application.submittedAt
                    ? `Submitted ${formatDate(bundle.application.submittedAt)}`
                    : 'Not yet submitted'}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                {VERIFICATION_STAGES.map((stage, idx) => {
                  const currentIdx = getStageIndex(bundle.application.status);
                  const isRejected = bundle.application.status === 'Rejected';
                  const reached = !isRejected && idx <= currentIdx;
                  return (
                    <div
                      key={stage.key}
                      className={`rounded-xl border p-3.5 transition ${
                        reached
                          ? 'border-indigo-200 bg-indigo-50/70'
                          : isRejected && idx === 1
                          ? 'border-rose-200 bg-rose-50'
                          : 'border-slate-200 bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-500">
                          Stage 0{idx + 1}
                        </span>
                        {reached && <CheckCircle2 className="h-4 w-4 text-indigo-600" />}
                      </div>
                      <p className="mt-1.5 text-xs font-bold text-slate-900">{stage.label}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Professional & Service Summary */}
            <div className="card p-6 lg:col-span-2 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <Briefcase className="h-5 w-5 text-indigo-600" />
                  <h3 className="text-base font-bold text-slate-900">
                    Professional & Service Overview
                  </h3>
                </div>
                <Link
                  to="/provider/onboarding"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Manage Details
                </Link>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Business Name</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {bundle.provider.businessName || 'Not provided'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">Experience</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {bundle.provider.experience?.years ?? 0} year(s)
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs font-semibold text-slate-500">Service Categories</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {bundle.provider.serviceCategories?.length ? (
                      bundle.provider.serviceCategories.map((cat) => (
                        <span
                          key={cat}
                          className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700"
                        >
                          {cat}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400">No categories selected yet</span>
                    )}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs font-semibold text-slate-500">Service Location</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-800">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    {bundle.provider.location?.city
                      ? `${bundle.provider.location.city}, ${bundle.provider.location.state}, ${bundle.provider.location.country} (${bundle.provider.location.serviceRadiusKm} km radius)`
                      : 'Location not configured'}
                  </p>
                </div>
              </div>

              {/* Submitted Documents */}
              <div className="border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <ShieldCheck className="h-4 w-4 text-indigo-600" />
                    Submitted Verification Documents ({bundle.application.documents.length})
                  </h4>
                </div>
                {bundle.application.documents.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                    No verification documents uploaded yet. Upload your Identity Proof and Address Proof in Step 5 of onboarding.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {bundle.application.documents.map((doc) => (
                      <div
                        key={doc._id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="h-4 w-4 shrink-0 text-indigo-600" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {doc.originalName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {formatDocumentType(doc.docType)} • {formatFileSize(doc.size)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Recent Notifications */}
            <div className="card p-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-indigo-600" />
                  <h3 className="text-base font-bold text-slate-900">Recent Notifications</h3>
                </div>
                <Link
                  to="/provider/notifications"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  View All
                </Link>
              </div>

              <div className="mt-4 space-y-3">
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500">No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n._id}
                      className={`rounded-xl border p-3 ${
                        n.isRead ? 'border-slate-100 bg-white' : 'border-indigo-200 bg-indigo-50/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900">{n.title}</p>
                        {!n.isRead && <span className="h-2 w-2 rounded-full bg-indigo-600" />}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{n.message}</p>
                      <p className="mt-1.5 text-[10px] text-slate-400">{formatDate(n.createdAt)}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <SecureDocumentModal document={previewDoc} onClose={() => setPreviewDoc(null)} />
    </PortalLayout>
  );
}
