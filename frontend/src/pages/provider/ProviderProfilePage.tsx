import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, ClipboardEdit, Download, Eye, FileText, Lock, MapPin, ShieldCheck, X } from 'lucide-react';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { StatusBadge } from '@/components/common/StatusBadge';
import { SecureDocumentModal } from '@/components/common/SecureDocumentModal';
import { ErrorState, Skeleton } from '@/components/common/States';
import { providerService } from '@/services/providerService';
import { extractApiError } from '@/services/api';
import { ProviderProfileBundle, VerificationDocument } from '@/types';
import { formatDateTime, formatDocumentType, formatFileSize } from '@/utils/formatters';

export function ProviderProfilePage() {
  const [bundle, setBundle] = useState<ProviderProfileBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<VerificationDocument | null>(null);
  const [publicPreviewOpen, setPublicPreviewOpen] = useState(false);

  const handleDownloadSummary = () => {
    if (!bundle) return;
    const summaryText = [
      'SERVICEHUB — APPLICATION SUMMARY',
      '========================================',
      `Applicant Name: ${bundle.user.name}`,
      `Email: ${bundle.user.email}`,
      `Phone: ${bundle.user.phone}`,
      `Application Status: ${bundle.application.status}`,
      `Profile Completion: ${bundle.completion}%`,
      `Business Name: ${bundle.provider.businessName || 'Not provided'}`,
      `Professional Title: ${bundle.provider.professionalTitle || 'Not provided'}`,
      `Experience: ${bundle.provider.experience?.years ?? 0} year(s)`,
      `Categories: ${(bundle.provider.serviceCategories || []).join(', ') || 'None'}`,
      `Skills: ${(bundle.provider.skills || []).join(', ') || 'None'}`,
      `Location: ${bundle.provider.location?.city || ''}, ${bundle.provider.location?.state || ''}, ${bundle.provider.location?.country || ''} (${bundle.provider.location?.serviceRadiusKm ?? 15} km)`,
      `Submitted At: ${formatDateTime(bundle.application.submittedAt)}`,
      `Reviewed At: ${formatDateTime(bundle.application.reviewedAt)}`,
      `Reviewer Remarks: ${bundle.application.reviewRemarks || 'None'}`,
      '',
      'Uploaded Verification Documents:',
      ...bundle.application.documents.map(
        (d, i) => `  ${i + 1}. ${d.originalName} [${formatDocumentType(d.docType)}] (${formatFileSize(d.size)})`
      ),
      '',
      'Review History:',
      ...bundle.application.reviewHistory.map(
        (h) => `  - ${formatDateTime(h.timestamp)}: ${h.action} (${h.statusFrom} -> ${h.statusTo}) by ${h.reviewerName}${h.remarks ? ` | ${h.remarks}` : ''}`
      ),
    ].join('\n');

    const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `servicehub-application-summary-${bundle.application._id}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await providerService.getProfile();
      setBundle(data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load provider profile.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  return (
    <PortalLayout
      title="My Profile & Application Status"
      subtitle="Full provider record, submitted verification documents, and review history"
    >
      {loading && <Skeleton className="h-96 w-full" />}
      {!loading && error && <ErrorState message={error} onRetry={loadProfile} />}

      {!loading && !error && bundle && (
        <div className="space-y-6">
          <div className="card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              {bundle.provider.profilePhoto?.url ? (
                <img
                  src={bundle.provider.profilePhoto.url}
                  alt={bundle.user.name}
                  className="h-16 w-16 rounded-2xl object-cover border border-slate-200"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-xl font-bold text-indigo-700">
                  {bundle.user.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {bundle.provider.businessName || bundle.user.name}
                  </h2>
                  <StatusBadge status={bundle.application.status} />
                </div>
                <p className="text-sm text-slate-600">
                  {bundle.provider.professionalTitle || 'Service Provider'} • {bundle.user.email}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPublicPreviewOpen(true)}
                className="btn-secondary text-xs"
              >
                <Eye className="h-4 w-4" />
                Public Preview
              </button>
              <button
                type="button"
                onClick={handleDownloadSummary}
                className="btn-secondary text-xs"
              >
                <Download className="h-4 w-4" />
                Download Summary
              </button>
              <Link to="/provider/onboarding" className="btn-primary text-xs">
                <ClipboardEdit className="h-4 w-4" />
                {bundle.application.status === 'Pending' ||
                bundle.application.status === 'Under Review'
                  ? 'View Onboarding Details'
                  : 'Edit Profile / Onboarding'}
              </Link>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="card p-6 lg:col-span-2 space-y-5">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                  Biography & Expertise
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  {bundle.provider.biography || 'No biography added yet.'}
                </p>
              </div>

              <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Categories</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {bundle.provider.serviceCategories?.map((c) => (
                      <span
                        key={c}
                        className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">Skills</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {bundle.provider.skills?.map((s) => (
                      <span
                        key={s}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold text-slate-500">Coverage Location</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-800">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  {bundle.provider.location?.city
                    ? `${bundle.provider.location.area ? `${bundle.provider.location.area}, ` : ''}${bundle.provider.location.city}, ${bundle.provider.location.state}, ${bundle.provider.location.country} (${bundle.provider.location.postalCode}) — ${bundle.provider.location.serviceRadiusKm} km radius`
                    : 'Not provided'}
                </p>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-indigo-600" />
                  Verification Documents
                </h4>
                <div className="space-y-2">
                  {bundle.application.documents.map((doc) => (
                    <div
                      key={doc._id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FileText className="h-4 w-4 text-indigo-600 shrink-0" />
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
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                    </div>
                  ))}
                  {bundle.application.documents.length === 0 && (
                    <p className="text-xs text-slate-500">No documents uploaded yet.</p>
                  )}
                </div>
              </div>
            </div>

            {/* Application Review History */}
            <div className="card p-6">
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 border-b border-slate-100 pb-4">
                <Clock className="h-5 w-5 text-indigo-600" />
                Application Timeline
              </h3>
              <div className="mt-4 space-y-4">
                {bundle.application.reviewHistory.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Application is currently in Draft status. History events appear once submitted.
                  </p>
                ) : (
                  [...bundle.application.reviewHistory].reverse().map((item) => (
                    <div
                      key={item._id}
                      className="relative border-l-2 border-indigo-200 pl-4 pb-2"
                    >
                      <span className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-indigo-600" />
                      <p className="text-xs font-bold text-slate-900 capitalize">
                        {item.action.replace('_', ' ')} ({item.statusFrom} → {item.statusTo})
                      </p>
                      {item.remarks && (
                        <p className="mt-1 text-xs text-slate-600">{item.remarks}</p>
                      )}
                      <p className="mt-1 text-[11px] text-slate-400">
                        {item.reviewerName} • {formatDateTime(item.timestamp)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <SecureDocumentModal document={previewDoc} onClose={() => setPreviewDoc(null)} />

      {publicPreviewOpen && bundle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Public Provider Profile Preview
              </h3>
              <button
                type="button"
                onClick={() => setPublicPreviewOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <div className="flex items-center gap-3">
                {bundle.provider.profilePhoto?.url ? (
                  <img
                    src={bundle.provider.profilePhoto.url}
                    alt={bundle.user.name}
                    className="h-14 w-14 rounded-2xl object-cover border border-slate-200"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-lg font-bold text-indigo-700">
                    {bundle.user.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {bundle.provider.businessName || bundle.user.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {bundle.provider.professionalTitle || 'Service Provider'}
                  </p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {bundle.provider.biography || 'No biography added yet.'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {bundle.provider.serviceCategories?.map((c) => (
                  <span
                    key={c}
                    className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700"
                  >
                    {c}
                  </span>
                ))}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Service Area: {bundle.provider.location?.city || '—'},{' '}
                {bundle.provider.location?.state || '—'} ({bundle.provider.location?.serviceRadiusKm ?? 15}{' '}
                km radius)
              </p>
              <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <Lock className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                Private street address, postal code, and verification documents are hidden from public view.
              </div>
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
