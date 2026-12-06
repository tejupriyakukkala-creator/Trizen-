import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  FileText,
  Loader2,
  Lock,
  Plus,
  Save,
  Send,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { toast } from 'sonner';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { SecureDocumentModal } from '@/components/common/SecureDocumentModal';
import { ErrorState, Skeleton } from '@/components/common/States';
import { providerService } from '@/services/providerService';
import { extractApiError } from '@/services/api';
import {
  Category,
  Certification,
  DocumentType,
  OfferedService,
  PreviousExperience,
  ProviderProfileBundle,
  Qualification,
  VerificationDocument,
} from '@/types';
import { DOCUMENT_TYPE_LABELS, formatDocumentType, formatFileSize } from '@/utils/formatters';

const STEPS = [
  { id: 1, title: 'Personal Info', desc: 'Contact & photo' },
  { id: 2, title: 'Professional', desc: 'Bio, skills & history' },
  { id: 3, title: 'Services', desc: 'Categories & pricing' },
  { id: 4, title: 'Location', desc: 'Area & radius' },
  { id: 5, title: 'Documents', desc: 'ID & certificates' },
  { id: 6, title: 'Review & Submit', desc: 'Final verification' },
];

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function ProviderOnboardingPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [bundle, setBundle] = useState<ProviderProfileBundle | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submissionDone, setSubmissionDone] = useState(false);

  // Photo & Document uploads
  const [photoProgress, setPhotoProgress] = useState<number | null>(null);
  const [docType, setDocType] = useState<DocumentType>('identity_proof');
  const [docProgress, setDocProgress] = useState<number | null>(null);
  const [previewDoc, setPreviewDoc] = useState<VerificationDocument | null>(null);

  // Editable form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [professionalTitle, setProfessionalTitle] = useState('');
  const [biography, setBiography] = useState('');
  const [expYears, setExpYears] = useState<number>(0);
  const [expSummary, setExpSummary] = useState('');
  const [prevExperience, setPrevExperience] = useState<PreviousExperience[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [qualifications, setQualifications] = useState<Qualification[]>([]);
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [serviceCategories, setServiceCategories] = useState<string[]>([]);
  const [subcategories, setSubcategories] = useState<string[]>([]);
  const [services, setServices] = useState<OfferedService[]>([]);
  const [pricingModel, setPricingModel] = useState<'hourly' | 'fixed' | 'range' | 'quote'>('hourly');
  const [minRate, setMinRate] = useState<number>(0);
  const [maxRate, setMaxRate] = useState<number>(0);
  const [currency, setCurrency] = useState('USD');
  const [availDays, setAvailDays] = useState<string[]>([]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [emergencyAvailable, setEmergencyAvailable] = useState(false);
  const [availNotes, setAvailNotes] = useState('');
  const [country, setCountry] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [serviceRadiusKm, setServiceRadiusKm] = useState<number>(15);
  const [address, setAddress] = useState('');

  const hydrateFromBundle = useCallback((data: ProviderProfileBundle) => {
    setBundle(data);
    setName(data.user.name || '');
    setPhone(data.user.phone || '');
    setDateOfBirth(data.provider.dateOfBirth ? data.provider.dateOfBirth.slice(0, 10) : '');
    setBusinessName(data.provider.businessName || '');
    setProfessionalTitle(data.provider.professionalTitle || '');
    setBiography(data.provider.biography || '');
    setExpYears(data.provider.experience?.years ?? 0);
    setExpSummary(data.provider.experience?.summary || '');
    setPrevExperience(data.provider.experience?.previousExperience || []);
    setSkills(data.provider.skills || []);
    setQualifications(data.provider.qualifications || []);
    setCertifications(data.provider.certifications || []);
    setServiceCategories(data.provider.serviceCategories || []);
    setSubcategories(data.provider.subcategories || []);
    setServices(data.provider.services || []);
    setPricingModel(data.provider.pricing?.model || 'hourly');
    setMinRate(data.provider.pricing?.minRate ?? 0);
    setMaxRate(data.provider.pricing?.maxRate ?? 0);
    setCurrency(data.provider.pricing?.currency || 'USD');
    setAvailDays(data.provider.availability?.days || []);
    setStartTime(data.provider.availability?.startTime || '09:00');
    setEndTime(data.provider.availability?.endTime || '18:00');
    setEmergencyAvailable(Boolean(data.provider.availability?.emergencyAvailable));
    setAvailNotes(data.provider.availability?.notes || '');
    setCountry(data.provider.location?.country || '');
    setStateVal(data.provider.location?.state || '');
    setCity(data.provider.location?.city || '');
    setArea(data.provider.location?.area || '');
    setPostalCode(data.provider.location?.postalCode || '');
    setServiceRadiusKm(data.provider.location?.serviceRadiusKm ?? 15);
    setAddress(data.provider.location?.address || '');
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, catRes] = await Promise.all([
        providerService.getProfile(),
        providerService.getCategories(),
      ]);
      hydrateFromBundle(profileRes);
      setCategories(catRes);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load onboarding data.'));
    } finally {
      setLoading(false);
    }
  }, [hydrateFromBundle]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const status = bundle?.application.status || 'Draft';
  const isLockedForReview = status === 'Pending' || status === 'Under Review';
  const isApproved = status === 'Approved';

  const buildPayload = () => ({
    name,
    phone,
    dateOfBirth: dateOfBirth || null,
    businessName,
    professionalTitle,
    biography,
    experience: {
      years: Number(expYears) || 0,
      summary: expSummary,
      previousExperience: prevExperience.filter((p) => p.role.trim() || p.company.trim()),
    },
    skills,
    qualifications: qualifications.filter((q) => q.title.trim()),
    certifications: certifications.filter((c) => c.name.trim()),
    serviceCategories,
    subcategories,
    services: services.filter((s) => s.name.trim()),
    pricing: {
      model: pricingModel,
      minRate: Number(minRate) || 0,
      maxRate: Number(maxRate) || 0,
      currency,
    },
    availability: {
      days: availDays,
      startTime,
      endTime,
      emergencyAvailable,
      notes: availNotes,
    },
    location: {
      country,
      state: stateVal,
      city,
      area,
      postalCode,
      serviceRadiusKm: Number(serviceRadiusKm) || 15,
      address,
    },
  });

  const handleSave = async (silent = false) => {
    if (isLockedForReview) return true;
    setSaving(true);
    try {
      await providerService.updateProfile(buildPayload());
      const fresh = await providerService.getProfile();
      hydrateFromBundle(fresh);
      if (!silent) toast.success('Progress saved as draft.');
      return true;
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save progress.'));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleNext = async () => {
    const ok = await handleSave(true);
    if (ok && step < 6) {
      setStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoProgress(10);
    try {
      await providerService.uploadPhoto(file, (pct) => setPhotoProgress(pct));
      const fresh = await providerService.getProfile();
      hydrateFromBundle(fresh);
      toast.success('Profile photo uploaded.');
    } catch (err) {
      toast.error(extractApiError(err, 'Photo upload failed.'));
    } finally {
      setPhotoProgress(null);
      e.target.value = '';
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocProgress(10);
    try {
      await providerService.uploadDocument(file, docType, (pct) => setDocProgress(pct));
      const fresh = await providerService.getProfile();
      hydrateFromBundle(fresh);
      toast.success('Verification document uploaded securely.');
    } catch (err) {
      toast.error(extractApiError(err, 'Document upload failed.'));
    } finally {
      setDocProgress(null);
      e.target.value = '';
    }
  };

  const handleDeleteDocument = async (documentId: string) => {
    try {
      await providerService.deleteDocument(documentId);
      const fresh = await providerService.getProfile();
      hydrateFromBundle(fresh);
      toast.success('Document removed.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to remove document.'));
    }
  };

  const handleSubmitApplication = async () => {
    setSubmitting(true);
    try {
      await providerService.updateProfile(buildPayload());
      if (status === 'Rejected') {
        await providerService.resubmitApplication();
        toast.success('Application resubmitted for review!');
      } else {
        await providerService.submitApplication();
        toast.success('Application submitted for verification!');
      }
      setConfirmSubmitOpen(false);
      setSubmissionDone(true);
      const fresh = await providerService.getProfile();
      hydrateFromBundle(fresh);
    } catch (err) {
      toast.error(extractApiError(err, 'Submission failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleCategory = (catName: string) => {
    if (isLockedForReview || isApproved) return;
    setServiceCategories((prev) =>
      prev.includes(catName) ? prev.filter((c) => c !== catName) : [...prev, catName]
    );
  };

  const toggleSubcategory = (subName: string) => {
    if (isLockedForReview || isApproved) return;
    setSubcategories((prev) =>
      prev.includes(subName) ? prev.filter((s) => s !== subName) : [...prev, subName]
    );
  };

  const addSkill = () => {
    const trimmed = skillInput.trim();
    if (!trimmed) return;
    if (!skills.includes(trimmed)) {
      setSkills([...skills, trimmed]);
    }
    setSkillInput('');
  };

  const availableSubcategories = categories
    .filter((c) => serviceCategories.includes(c.name))
    .flatMap((c) => c.subcategories);

  return (
    <PortalLayout
      title="Provider Onboarding"
      subtitle="Complete all six steps and submit verification documents for administrator review"
    >
      {loading && (
        <div className="space-y-6">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      )}

      {!loading && error && <ErrorState message={error} onRetry={loadAll} />}

      {!loading && !error && bundle && submissionDone && (
        <div className="card mx-auto max-w-2xl p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h2 className="mt-5 text-2xl font-extrabold text-slate-900">
            Application Submitted for Verification
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Thank you! Your professional details and verification documents are now in the
            administrator review queue. You will receive an in-app notification as soon as your
            application status changes.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/provider/dashboard')}
              className="btn-primary"
            >
              Return to Dashboard
            </button>
            <button
              type="button"
              onClick={() => setSubmissionDone(false)}
              className="btn-secondary"
            >
              View Submitted Summary
            </button>
          </div>
        </div>
      )}

      {!loading && !error && bundle && !submissionDone && (
        <div className="space-y-6">
          {/* Top Status & Completion Strip */}
          <div className="card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={status} size="md" />
              <span className="text-sm font-semibold text-slate-700">
                Profile Completion: <span className="text-indigo-600">{bundle.completion}%</span>
              </span>
            </div>
            {!isLockedForReview && (
              <button
                type="button"
                onClick={() => handleSave(false)}
                disabled={saving}
                className="btn-secondary text-xs"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Draft
              </button>
            )}
          </div>

          {isLockedForReview && (
            <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-900">
              <Lock className="h-5 w-5 shrink-0 text-indigo-600 mt-0.5" />
              <div>
                <p className="font-bold">Application Locked During Review</p>
                <p className="mt-0.5 text-xs text-indigo-800">
                  Your application is currently <strong>{status}</strong>. Editing is temporarily
                  locked to preserve audit integrity until an administrator completes the review.
                </p>
              </div>
            </div>
          )}

          {status === 'Rejected' && (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <p className="font-bold">Resubmission Required — Reviewer Remarks</p>
                <p className="mt-0.5 text-xs text-rose-800">
                  {bundle.application.reviewRemarks ||
                    'Update the requested fields or documents and resubmit in Step 6.'}
                </p>
              </div>
            </div>
          )}

          {/* Stepper Navigation */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {STEPS.map((s) => {
              const active = step === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200'
                  }`}
                >
                  <span
                    className={`text-[11px] font-bold ${
                      active ? 'text-indigo-200' : 'text-slate-400'
                    }`}
                  >
                    Step {s.id}
                  </span>
                  <span className="mt-0.5 text-xs font-bold">{s.title}</span>
                  <span
                    className={`text-[11px] truncate w-full ${
                      active ? 'text-indigo-100' : 'text-slate-500'
                    }`}
                  >
                    {s.desc}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Step Content */}
          <div className="card p-6 sm:p-8">
            {/* STEP 1 */}
            {step === 1 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Step 1: Personal Information</h2>
                  <p className="text-xs text-slate-500">
                    Provide your contact details and upload a clear professional profile photo.
                  </p>
                </div>

                {/* Photo upload */}
                <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:flex-row sm:items-center">
                  {bundle.provider.profilePhoto?.url ? (
                    <img
                      src={bundle.provider.profilePhoto.url}
                      alt={name}
                      className="h-20 w-20 rounded-2xl object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-indigo-100 text-2xl font-bold text-indigo-700">
                      {name?.charAt(0).toUpperCase() || 'P'}
                    </div>
                  )}
                  <div className="flex-1">
                    <p className="text-sm font-bold text-slate-900">Profile Photo</p>
                    <p className="text-xs text-slate-500">
                      JPG, JPEG, PNG, or WEBP up to 5 MB. Stored securely via Cloudinary.
                    </p>
                    <div className="mt-3 flex items-center gap-3">
                      <label className="btn-secondary cursor-pointer text-xs">
                        <Camera className="h-4 w-4" />
                        {photoProgress !== null ? `Uploading ${photoProgress}%` : 'Upload Photo'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handlePhotoChange}
                          disabled={isLockedForReview || photoProgress !== null}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={isLockedForReview || isApproved}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={bundle.user.email}
                      disabled
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      disabled={isLockedForReview || isApproved}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      disabled={isLockedForReview || isApproved}
                      className="input-field"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2 */}
            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Step 2: Professional Information
                  </h2>
                  <p className="text-xs text-slate-500">
                    Share your business identity, experience, skills, qualifications, and certifications.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Business / Provider Name *
                    </label>
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      disabled={isLockedForReview || isApproved}
                      placeholder="Apex Home Solutions LLC"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Professional Title *
                    </label>
                    <input
                      type="text"
                      value={professionalTitle}
                      onChange={(e) => setProfessionalTitle(e.target.value)}
                      disabled={isLockedForReview || isApproved}
                      placeholder="Master Electrician & Smart Home Specialist"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Years of Experience *
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={70}
                      value={expYears}
                      onChange={(e) => setExpYears(Number(e.target.value))}
                      disabled={isLockedForReview || isApproved}
                      className="input-field"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Short Biography * (minimum 20 characters)
                  </label>
                  <textarea
                    rows={3}
                    value={biography}
                    onChange={(e) => setBiography(e.target.value)}
                    disabled={isLockedForReview}
                    placeholder="Describe your background, specializations, and service philosophy..."
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Experience Summary
                  </label>
                  <textarea
                    rows={2}
                    value={expSummary}
                    onChange={(e) => setExpSummary(e.target.value)}
                    disabled={isLockedForReview}
                    placeholder="Highlight notable projects, industries served, or safety track record..."
                    className="input-field"
                  />
                </div>

                {/* Skills */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Skills *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addSkill();
                        }
                      }}
                      disabled={isLockedForReview}
                      placeholder="Add a skill (e.g., Panel Upgrades)"
                      className="input-field"
                    />
                    <button
                      type="button"
                      onClick={addSkill}
                      disabled={isLockedForReview}
                      className="btn-secondary shrink-0"
                    >
                      <Plus className="h-4 w-4" />
                      Add
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {skills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700"
                      >
                        {skill}
                        {!isLockedForReview && (
                          <button
                            type="button"
                            onClick={() => setSkills(skills.filter((s) => s !== skill))}
                            className="text-indigo-500 hover:text-indigo-900"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Qualifications */}
                <div className="space-y-3 border-t border-slate-100 pt-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Qualifications</h3>
                    {!isLockedForReview && !isApproved && (
                      <button
                        type="button"
                        onClick={() =>
                          setQualifications([...qualifications, { title: '', institution: '', year: '' }])
                        }
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Qualification
                      </button>
                    )}
                  </div>
                  {qualifications.map((q, idx) => (
                    <div key={idx} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-12">
                      <input
                        type="text"
                        value={q.title}
                        onChange={(e) => {
                          const next = [...qualifications];
                          next[idx] = { ...q, title: e.target.value };
                          setQualifications(next);
                        }}
                        disabled={isLockedForReview || isApproved}
                        placeholder="Degree / Diploma Title"
                        className="input-field sm:col-span-5"
                      />
                      <input
                        type="text"
                        value={q.institution}
                        onChange={(e) => {
                          const next = [...qualifications];
                          next[idx] = { ...q, institution: e.target.value };
                          setQualifications(next);
                        }}
                        disabled={isLockedForReview || isApproved}
                        placeholder="Institution"
                        className="input-field sm:col-span-4"
                      />
                      <input
                        type="text"
                        value={q.year}
                        onChange={(e) => {
                          const next = [...qualifications];
                          next[idx] = { ...q, year: e.target.value };
                          setQualifications(next);
                        }}
                        disabled={isLockedForReview || isApproved}
                        placeholder="Year"
                        className="input-field sm:col-span-2"
                      />
                      {!isLockedForReview && !isApproved && (
                        <button
                          type="button"
                          onClick={() =>
                            setQualifications(qualifications.filter((_, i) => i !== idx))
                          }
                          className="flex items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50 sm:col-span-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Certifications */}
                <div className="space-y-3 border-t border-slate-100 pt-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Certifications & Licenses</h3>
                    {!isLockedForReview && !isApproved && (
                      <button
                        type="button"
                        onClick={() =>
                          setCertifications([
                            ...certifications,
                            { name: '', issuer: '', year: '', credentialId: '' },
                          ])
                        }
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Certification
                      </button>
                    )}
                  </div>
                  {certifications.map((c, idx) => (
                    <div key={idx} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-12">
                      <input
                        type="text"
                        value={c.name}
                        onChange={(e) => {
                          const next = [...certifications];
                          next[idx] = { ...c, name: e.target.value };
                          setCertifications(next);
                        }}
                        disabled={isLockedForReview || isApproved}
                        placeholder="Certification Name"
                        className="input-field sm:col-span-4"
                      />
                      <input
                        type="text"
                        value={c.issuer}
                        onChange={(e) => {
                          const next = [...certifications];
                          next[idx] = { ...c, issuer: e.target.value };
                          setCertifications(next);
                        }}
                        disabled={isLockedForReview || isApproved}
                        placeholder="Issuing Body"
                        className="input-field sm:col-span-3"
                      />
                      <input
                        type="text"
                        value={c.credentialId}
                        onChange={(e) => {
                          const next = [...certifications];
                          next[idx] = { ...c, credentialId: e.target.value };
                          setCertifications(next);
                        }}
                        disabled={isLockedForReview || isApproved}
                        placeholder="License / ID"
                        className="input-field sm:col-span-2"
                      />
                      <input
                        type="text"
                        value={c.year}
                        onChange={(e) => {
                          const next = [...certifications];
                          next[idx] = { ...c, year: e.target.value };
                          setCertifications(next);
                        }}
                        disabled={isLockedForReview || isApproved}
                        placeholder="Year"
                        className="input-field sm:col-span-2"
                      />
                      {!isLockedForReview && !isApproved && (
                        <button
                          type="button"
                          onClick={() =>
                            setCertifications(certifications.filter((_, i) => i !== idx))
                          }
                          className="flex items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50 sm:col-span-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Previous Experience */}
                <div className="space-y-3 border-t border-slate-100 pt-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Previous Experience</h3>
                    {!isLockedForReview && !isApproved && (
                      <button
                        type="button"
                        onClick={() =>
                          setPrevExperience([
                            ...prevExperience,
                            { role: '', company: '', duration: '', description: '' },
                          ])
                        }
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Role
                      </button>
                    )}
                  </div>
                  {prevExperience.map((exp, idx) => (
                    <div key={idx} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-12">
                      <input
                        type="text"
                        value={exp.role}
                        onChange={(e) => {
                          const next = [...prevExperience];
                          next[idx] = { ...exp, role: e.target.value };
                          setPrevExperience(next);
                        }}
                        disabled={isLockedForReview || isApproved}
                        placeholder="Role / Position"
                        className="input-field sm:col-span-4"
                      />
                      <input
                        type="text"
                        value={exp.company}
                        onChange={(e) => {
                          const next = [...prevExperience];
                          next[idx] = { ...exp, company: e.target.value };
                          setPrevExperience(next);
                        }}
                        disabled={isLockedForReview || isApproved}
                        placeholder="Company"
                        className="input-field sm:col-span-4"
                      />
                      <input
                        type="text"
                        value={exp.duration}
                        onChange={(e) => {
                          const next = [...prevExperience];
                          next[idx] = { ...exp, duration: e.target.value };
                          setPrevExperience(next);
                        }}
                        disabled={isLockedForReview || isApproved}
                        placeholder="e.g., 2020-2024"
                        className="input-field sm:col-span-3"
                      />
                      {!isLockedForReview && !isApproved && (
                        <button
                          type="button"
                          onClick={() =>
                            setPrevExperience(prevExperience.filter((_, i) => i !== idx))
                          }
                          className="flex items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50 sm:col-span-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 3 */}
            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Step 3: Service Information</h2>
                  <p className="text-xs text-slate-500">
                    Select your service categories, specific services, pricing structure, and weekly availability.
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-700">
                    Service Categories *
                  </label>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {categories.map((cat) => {
                      const selected = serviceCategories.includes(cat.name);
                      return (
                        <button
                          key={cat._id}
                          type="button"
                          onClick={() => toggleCategory(cat.name)}
                          disabled={isLockedForReview || isApproved}
                          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                            selected
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200'
                          }`}
                        >
                          <span>{cat.name}</span>
                          {selected && <Check className="h-4 w-4 text-indigo-600" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {availableSubcategories.length > 0 && (
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-700">
                      Subcategories
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {availableSubcategories.map((sub) => {
                        const selected = subcategories.includes(sub);
                        return (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => toggleSubcategory(sub)}
                            disabled={isLockedForReview || isApproved}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                              selected
                                ? 'border-indigo-600 bg-indigo-600 text-white'
                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-200'
                            }`}
                          >
                            {sub}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Offered Services */}
                <div className="space-y-3 border-t border-slate-100 pt-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Offered Services *</h3>
                    {!isLockedForReview && (
                      <button
                        type="button"
                        onClick={() =>
                          setServices([
                            ...services,
                            {
                              name: '',
                              category: serviceCategories[0] || '',
                              description: '',
                              price: 0,
                              pricingType: 'hourly',
                            },
                          ])
                        }
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Service
                      </button>
                    )}
                  </div>
                  {services.length === 0 && (
                    <p className="text-xs text-slate-500">
                      Add at least one specific service you offer to customers.
                    </p>
                  )}
                  {services.map((svc, idx) => (
                    <div key={idx} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-12">
                      <input
                        type="text"
                        value={svc.name}
                        onChange={(e) => {
                          const next = [...services];
                          next[idx] = { ...svc, name: e.target.value };
                          setServices(next);
                        }}
                        disabled={isLockedForReview}
                        placeholder="Service name (e.g., Circuit Panel Upgrade)"
                        className="input-field sm:col-span-5"
                      />
                      <input
                        type="number"
                        min={0}
                        value={svc.price}
                        onChange={(e) => {
                          const next = [...services];
                          next[idx] = { ...svc, price: Number(e.target.value) };
                          setServices(next);
                        }}
                        disabled={isLockedForReview}
                        placeholder="Price"
                        className="input-field sm:col-span-3"
                      />
                      <select
                        value={svc.pricingType}
                        onChange={(e) => {
                          const next = [...services];
                          next[idx] = {
                            ...svc,
                            pricingType: e.target.value as OfferedService['pricingType'],
                          };
                          setServices(next);
                        }}
                        disabled={isLockedForReview}
                        className="input-field sm:col-span-3"
                      >
                        <option value="hourly">Hourly</option>
                        <option value="fixed">Fixed</option>
                        <option value="starting_at">Starting At</option>
                        <option value="quote">Custom Quote</option>
                      </select>
                      {!isLockedForReview && (
                        <button
                          type="button"
                          onClick={() => setServices(services.filter((_, i) => i !== idx))}
                          className="flex items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50 sm:col-span-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Pricing & Availability */}
                <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Pricing Model
                    </label>
                    <select
                      value={pricingModel}
                      onChange={(e) =>
                        setPricingModel(e.target.value as 'hourly' | 'fixed' | 'range' | 'quote')
                      }
                      disabled={isLockedForReview}
                      className="input-field"
                    >
                      <option value="hourly">Hourly Rate</option>
                      <option value="fixed">Fixed Package</option>
                      <option value="range">Price Range</option>
                      <option value="quote">By Quote</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Min Rate
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={minRate}
                      onChange={(e) => setMinRate(Number(e.target.value))}
                      disabled={isLockedForReview}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Max Rate
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={maxRate}
                      onChange={(e) => setMaxRate(Number(e.target.value))}
                      disabled={isLockedForReview}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Currency
                    </label>
                    <input
                      type="text"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                      disabled={isLockedForReview}
                      className="input-field"
                    />
                  </div>
                </div>

                <div className="space-y-3 border-t border-slate-100 pt-5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Weekly Availability
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {WEEKDAYS.map((day) => {
                      const active = availDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() =>
                            setAvailDays(
                              active ? availDays.filter((d) => d !== day) : [...availDays, day]
                            )
                          }
                          disabled={isLockedForReview}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                            active
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          {day.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3 pt-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Start Time
                      </label>
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        disabled={isLockedForReview}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        End Time
                      </label>
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        disabled={isLockedForReview}
                        className="input-field"
                      />
                    </div>
                    <label className="flex items-center gap-2 pt-6 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={emergencyAvailable}
                        onChange={(e) => setEmergencyAvailable(e.target.checked)}
                        disabled={isLockedForReview}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                      Available for urgent / emergency calls
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4 */}
            {step === 4 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Step 4: Location Information</h2>
                  <p className="text-xs text-slate-500">
                    Define your service area and operational radius. Street addresses are kept private for verification only.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Country *
                    </label>
                    <input
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      disabled={isLockedForReview || isApproved}
                      placeholder="United States"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      State / Province *
                    </label>
                    <input
                      type="text"
                      value={stateVal}
                      onChange={(e) => setStateVal(e.target.value)}
                      disabled={isLockedForReview || isApproved}
                      placeholder="California"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      City *
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      disabled={isLockedForReview || isApproved}
                      placeholder="San Francisco"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Area / Neighborhood
                    </label>
                    <input
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      disabled={isLockedForReview || isApproved}
                      placeholder="Downtown / SoMa"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Postal Code *
                    </label>
                    <input
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      disabled={isLockedForReview || isApproved}
                      placeholder="94105"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Service Coverage Radius (km) *
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={serviceRadiusKm}
                      onChange={(e) => setServiceRadiusKm(Number(e.target.value))}
                      disabled={isLockedForReview}
                      className="input-field"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Full Street Address (Private — Administrator Verification Only)
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      disabled={isLockedForReview || isApproved}
                      placeholder="123 Market St, Suite 400"
                      className="input-field"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 5 */}
            {step === 5 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Step 5: Verification Documents
                  </h2>
                  <p className="text-xs text-slate-500">
                    Upload clear copies of your <strong>Identity Proof</strong> and{' '}
                    <strong>Address Proof</strong> (required), plus any professional certificates.
                    Files are stored with authenticated access in Cloudinary (PDF, JPG, JPEG, PNG up to 10 MB).
                  </p>
                </div>

                {!isLockedForReview && !isApproved && (
                  <div className="rounded-2xl border border-dashed border-indigo-300 bg-indigo-50/40 p-5 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Document Type
                        </label>
                        <select
                          value={docType}
                          onChange={(e) => setDocType(e.target.value as DocumentType)}
                          className="input-field"
                        >
                          {Object.entries(DOCUMENT_TYPE_LABELS).map(([val, label]) => (
                            <option key={val} value={val}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-end">
                        <label className="btn-primary w-full cursor-pointer">
                          <UploadCloud className="h-4 w-4" />
                          {docProgress !== null
                            ? `Uploading ${docProgress}%`
                            : 'Select & Upload File'}
                          <input
                            type="file"
                            accept="application/pdf,image/jpeg,image/png"
                            onChange={handleDocumentUpload}
                            disabled={docProgress !== null}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                    {docProgress !== null && (
                      <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-100">
                        <div
                          className="h-full bg-indigo-600 transition-all"
                          style={{ width: `${docProgress}%` }}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Uploaded docs list */}
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">
                    Uploaded Documents ({bundle.application.documents.length})
                  </h3>
                  {bundle.application.documents.length === 0 ? (
                    <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                      No documents uploaded yet. At minimum, upload an Identity Proof and an Address Proof.
                    </p>
                  ) : (
                    bundle.application.documents.map((doc) => (
                      <div
                        key={doc._id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                            <FileText className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {doc.originalName}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatDocumentType(doc.docType)} • {formatFileSize(doc.size)}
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
                            Preview
                          </button>
                          {!isLockedForReview && !isApproved && (
                            <button
                              type="button"
                              onClick={() => handleDeleteDocument(doc._id)}
                              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* STEP 6 */}
            {step === 6 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Step 6: Review & Submission
                  </h2>
                  <p className="text-xs text-slate-500">
                    Verify all details below before submitting your application for administrator approval.
                  </p>
                </div>

                {!bundle.readiness.isReady && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-sm font-bold text-amber-900">
                      Complete the following mandatory items before submitting:
                    </p>
                    <ul className="mt-2 list-disc pl-5 text-xs text-amber-800 space-y-1">
                      {bundle.readiness.missing.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase text-slate-500">Personal</p>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="text-xs font-semibold text-indigo-600"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="text-sm font-bold text-slate-900">{name}</p>
                    <p className="text-xs text-slate-600">{bundle.user.email}</p>
                    <p className="text-xs text-slate-600">{phone}</p>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase text-slate-500">Professional</p>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="text-xs font-semibold text-indigo-600"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="text-sm font-bold text-slate-900">
                      {businessName || 'Not set'}
                    </p>
                    <p className="text-xs text-slate-600">
                      {professionalTitle || 'No title'} • {expYears} yrs exp
                    </p>
                    <p className="text-xs text-slate-600">{skills.length} skill(s) listed</p>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase text-slate-500">Services</p>
                      <button
                        type="button"
                        onClick={() => setStep(3)}
                        className="text-xs font-semibold text-indigo-600"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="text-xs text-slate-700">
                      Categories: {serviceCategories.join(', ') || 'None'}
                    </p>
                    <p className="text-xs text-slate-600">
                      {services.length} service(s) • {pricingModel} ({currency} {minRate}–{maxRate})
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase text-slate-500">Location & Docs</p>
                      <button
                        type="button"
                        onClick={() => setStep(4)}
                        className="text-xs font-semibold text-indigo-600"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="text-xs text-slate-700">
                      {city ? `${city}, ${stateVal}, ${country}` : 'Location incomplete'}
                    </p>
                    <p className="text-xs text-slate-600">
                      {bundle.application.documents.length} verification document(s) uploaded
                    </p>
                  </div>
                </div>

                {(status === 'Draft' || status === 'Rejected') && (
                  <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
                    <button
                      type="button"
                      onClick={() => handleSave(false)}
                      disabled={saving}
                      className="btn-secondary"
                    >
                      Save as Draft
                    </button>
                    <button
                      type="button"
                      disabled={!bundle.readiness.isReady || submitting}
                      onClick={() => setConfirmSubmitOpen(true)}
                      className="btn-primary"
                    >
                      <Send className="h-4 w-4" />
                      {status === 'Rejected' ? 'Resubmit Application' : 'Submit for Verification'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Wizard Footer Navigation */}
            <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                disabled={step === 1}
                className="btn-secondary"
              >
                <ArrowLeft className="h-4 w-4" />
                Previous
              </button>

              {step < 6 && (
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={saving}
                  className="btn-primary"
                >
                  {saving ? 'Saving...' : 'Save & Continue'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmSubmitOpen}
        title={status === 'Rejected' ? 'Resubmit Application?' : 'Submit Application for Review?'}
        description="Once submitted, your profile and verification documents will be locked while an administrator reviews your application."
        confirmLabel={status === 'Rejected' ? 'Confirm Resubmission' : 'Confirm Submission'}
        loading={submitting}
        onConfirm={handleSubmitApplication}
        onCancel={() => setConfirmSubmitOpen(false)}
      />

      <SecureDocumentModal document={previewDoc} onClose={() => setPreviewDoc(null)} />
    </PortalLayout>
  );
}
