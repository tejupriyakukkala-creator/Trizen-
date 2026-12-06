import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { SecureDocumentModal } from '@/components/common/SecureDocumentModal';
import { ErrorState, Skeleton } from '@/components/common/States';
import { adminService, AdminProviderDetailResponse } from '@/services/adminService';
import { api, extractApiError, resolveApiAssetPath } from '@/services/api';
import { VerificationDocument } from '@/types';
import {
  formatDate,
  formatDateTime,
  formatDocumentType,
  formatFileSize,
} from '@/utils/formatters';

type ReviewActionType = 'under_review' | 'approve' | 'reject' | 'request_info';

export function AdminProviderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<AdminProviderDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [previewDoc, setPreviewDoc] = useState<VerificationDocument | null>(null);
  const [remarks, setRemarks] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [pendingAction, setPendingAction] = useState<ReviewActionType | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await adminService.getProviderDetail(id);
      setDetail(data);
      setInternalNotes(data.application.internalNotes || '');
    } catch (err) {
      setError(extractApiError(err, 'Unable to load provider details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleDownloadDocument = async (doc: VerificationDocument) => {
    try {
      const res = await api.get(resolveApiAssetPath(`${doc.viewUrl}?download=1`), {
        responseType: 'blob',
      });
      const blobUrl = URL.createObjectURL(new Blob([res.data], { type: doc.mimeType }));
      const a = window.document.createElement('a');
      a.href = blobUrl;
      a.download = doc.originalName;
      window.document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      toast.error(extractApiError(err, 'Authorized download failed.'));
    }
  };

  const triggerReview = (action: ReviewActionType) => {
    if (action === 'reject' && remarks.trim().length < 10) {
      toast.error('Rejection remarks are mandatory (at least 10 characters).');
      return;
    }
    if (action === 'request_info' && remarks.trim().length < 5) {
      toast.error('Please enter details explaining what additional information is needed.');
      return;
    }
    setPendingAction(action);
  };

  const confirmReview = async () => {
    if (!id || !pendingAction) return;
    setSubmittingReview(true);
    try {
      await adminService.reviewApplication(id, {
        action: pendingAction,
        remarks: remarks.trim(),
        internalNotes: internalNotes.trim(),
      });
      toast.success('Application review decision saved.');
      setPendingAction(null);
      setRemarks('');
      await loadDetail();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to submit review decision.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  const status = detail?.application.status;
  const canReview = status === 'Pending' || status === 'Under Review';

  return (
    <PortalLayout
      title="Provider Verification & Review"
      subtitle="Inspect provider profile, verify protected documents, and record review decisions"
    >
      <div className="mb-4">
        <Link
          to="/admin/providers"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Provider Directory
        </Link>
      </div>

      {loading && <Skeleton className="h-96 w-full" />}
      {!loading && error && <ErrorState message={error} onRetry={loadDetail} />}

      {!loading && !error && detail && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left 8 Columns: Profile & Documents */}
          <div className="space-y-6 lg:col-span-8">
            {/* Identity Header */}
            <div className="card p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-4">
                  {detail.provider.profilePhoto?.url ? (
                    <img
                      src={detail.provider.profilePhoto.url}
                      alt={detail.user.name}
                      className="h-16 w-16 rounded-2xl object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-xl font-bold text-indigo-700">
                      {detail.user.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-xl font-extrabold text-slate-900">{detail.user.name}</h2>
                      <StatusBadge status={detail.application.status} size="md" />
                    </div>
                    <p className="mt-0.5 text-sm font-medium text-slate-600">
                      {detail.provider.businessName || 'No business name'} •{' '}
                      {detail.provider.professionalTitle || 'No title'}
                    </p>
                  </div>
                </div>
                <div className="text-xs text-slate-500">
                  <p>Registered: {formatDate(detail.user.createdAt)}</p>
                  <p>Completion: {detail.provider.profileCompletion}%</p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-xs text-slate-600">
                <span className="flex items-center gap-1.5">
                  <Mail className="h-4 w-4 text-slate-400" /> {detail.user.email}
                </span>
                <span className="flex items-center gap-1.5">
                  <Phone className="h-4 w-4 text-slate-400" /> {detail.user.phone}
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  {detail.provider.location?.city
                    ? `${detail.provider.location.address ? `${detail.provider.location.address}, ` : ''}${detail.provider.location.city}, ${detail.provider.location.state}, ${detail.provider.location.country} (${detail.provider.location.postalCode}) — ${detail.provider.location.serviceRadiusKm} km`
                    : 'No location provided'}
                </span>
              </div>
            </div>

            {/* Professional & Service Details */}
            <div className="card p-6 space-y-5">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                  Biography & Experience ({detail.provider.experience?.years ?? 0} yrs)
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  {detail.provider.biography || 'Not provided.'}
                </p>
                {detail.provider.experience?.summary && (
                  <p className="mt-2 text-xs text-slate-600">
                    {detail.provider.experience.summary}
                  </p>
                )}
              </div>

              <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-bold text-slate-500">Service Categories</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {detail.provider.serviceCategories?.map((c) => (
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
                  <p className="text-xs font-bold text-slate-500">Skills</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {detail.provider.skills?.map((s) => (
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

              {detail.provider.services?.length > 0 && (
                <div className="border-t border-slate-100 pt-4">
                  <p className="mb-2 text-xs font-bold text-slate-500">Offered Services</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {detail.provider.services.map((svc, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 p-3 text-xs">
                        <p className="font-bold text-slate-900">{svc.name}</p>
                        <p className="text-slate-500">
                          {detail.provider.pricing?.currency || 'USD'} {svc.price} ({svc.pricingType})
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(detail.provider.qualifications?.length > 0 ||
                detail.provider.certifications?.length > 0) && (
                <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 text-xs">
                  <div>
                    <p className="mb-1.5 font-bold text-slate-500">Qualifications</p>
                    {detail.provider.qualifications.map((q, i) => (
                      <p key={i} className="text-slate-700">
                        • {q.title} {q.institution ? `(${q.institution})` : ''} {q.year}
                      </p>
                    ))}
                  </div>
                  <div>
                    <p className="mb-1.5 font-bold text-slate-500">Certifications</p>
                    {detail.provider.certifications.map((c, i) => (
                      <p key={i} className="text-slate-700">
                        • {c.name} {c.issuer ? `— ${c.issuer}` : ''} {c.credentialId ? `#${c.credentialId}` : ''}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Verification Documents */}
            <div className="card p-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-indigo-600" />
                  <h3 className="text-base font-bold text-slate-900">
                    Protected Verification Documents ({detail.application.documents.length})
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                  Authorized Admin Access Only
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                {detail.application.documents.length === 0 ? (
                  <p className="text-xs text-slate-500">No verification documents uploaded.</p>
                ) : (
                  detail.application.documents.map((doc) => (
                    <div
                      key={doc._id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FileText className="h-5 w-5 text-indigo-600 shrink-0" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {doc.originalName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatDocumentType(doc.docType)} • {formatFileSize(doc.size)} • Uploaded{' '}
                            {formatDate(doc.uploadedAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Secure Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadDocument(doc)}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right 4 Columns: Review Controls & History */}
          <div className="space-y-6 lg:col-span-4">
            {/* Completeness Check */}
            <div className="card p-5">
              <h3 className="text-sm font-bold text-slate-900">Verification Readiness Check</h3>
              {detail.readiness.isReady ? (
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  All mandatory profile fields and required documents are complete.
                </div>
              ) : (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    Missing Mandatory Items
                  </p>
                  <ul className="mt-2 list-disc pl-4 text-xs text-amber-800 space-y-1">
                    {detail.readiness.missing.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Review Action Panel */}
            <div className="card p-5 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Application Review</h3>

              {detail.application.reviewRemarks && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs">
                  <p className="font-bold text-slate-700">Previous Remarks:</p>
                  <p className="mt-1 text-slate-600">{detail.application.reviewRemarks}</p>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Reviewer Remarks (visible to provider; mandatory for rejection)
                </label>
                <textarea
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  disabled={!canReview}
                  placeholder="Enter approval note or clear reasons for rejection / requested changes..."
                  className="input-field"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Internal Admin Notes (private)
                </label>
                <textarea
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  disabled={!canReview}
                  placeholder="Internal verification checklist or compliance notes..."
                  className="input-field"
                />
              </div>

              {canReview ? (
                <div className="space-y-2.5 pt-2">
                  {status === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => triggerReview('under_review')}
                      className="btn-secondary w-full"
                    >
                      <Eye className="h-4 w-4" />
                      Mark as Under Review
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!detail.readiness.isReady}
                    onClick={() => triggerReview('approve')}
                    className="btn-success w-full"
                    title={
                      !detail.readiness.isReady
                        ? 'Complete mandatory checks required before approval'
                        : ''
                    }
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Approve Provider
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerReview('request_info')}
                    className="btn-secondary w-full border-amber-300 text-amber-800 hover:bg-amber-50"
                  >
                    Request Additional Information
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerReview('reject')}
                    className="btn-danger w-full"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject Application
                  </button>
                </div>
              ) : (
                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  Review actions are available when an application is <strong>Pending</strong> or{' '}
                  <strong>Under Review</strong>. Current status: <strong>{status}</strong>.
                </p>
              )}
            </div>

            {/* Review History */}
            <div className="card p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                <Clock className="h-4 w-4 text-indigo-600" />
                Audit & Review History
              </h3>
              <div className="mt-4 space-y-4">
                {detail.application.reviewHistory.length === 0 ? (
                  <p className="text-xs text-slate-500">No review events recorded yet.</p>
                ) : (
                  [...detail.application.reviewHistory].reverse().map((entry) => (
                    <div key={entry._id} className="border-l-2 border-indigo-200 pl-3.5">
                      <p className="text-xs font-bold text-slate-900 capitalize">
                        {entry.action.replace('_', ' ')} ({entry.statusFrom} → {entry.statusTo})
                      </p>
                      {entry.remarks && (
                        <p className="mt-0.5 text-xs text-slate-700">{entry.remarks}</p>
                      )}
                      {entry.internalNotes && (
                        <p className="mt-0.5 text-[11px] italic text-slate-500">
                          Internal: {entry.internalNotes}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-slate-400">
                        {entry.reviewerName} • {formatDateTime(entry.timestamp)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={pendingAction !== null}
        title={
          pendingAction === 'approve'
            ? 'Approve Service Provider?'
            : pendingAction === 'reject'
            ? 'Reject Provider Application?'
            : pendingAction === 'request_info'
            ? 'Request Additional Information?'
            : 'Mark Application Under Review?'
        }
        description={
          pendingAction === 'approve'
            ? 'This will verify the provider and send an approval notification.'
            : pendingAction === 'reject'
            ? 'The provider will be notified with your rejection remarks and allowed to edit and resubmit.'
            : pendingAction === 'request_info'
            ? 'The provider will be notified to supply the requested updates and resubmit.'
            : 'This moves the application into Under Review and notifies the provider.'
        }
        variant={
          pendingAction === 'approve'
            ? 'success'
            : pendingAction === 'reject'
            ? 'danger'
            : 'primary'
        }
        confirmLabel="Confirm Decision"
        loading={submittingReview}
        onConfirm={confirmReview}
        onCancel={() => setPendingAction(null)}
      />

      <SecureDocumentModal document={previewDoc} onClose={() => setPreviewDoc(null)} />
    </PortalLayout>
  );
}
