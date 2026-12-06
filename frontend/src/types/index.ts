export type UserRole = 'provider' | 'admin';

export type ApplicationStatus = 'Draft' | 'Pending' | 'Under Review' | 'Approved' | 'Rejected';

export type DocumentType =
  | 'identity_proof'
  | 'address_proof'
  | 'professional_certificate'
  | 'qualification_document'
  | 'other';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description: string;
  subcategories: string[];
  isActive: boolean;
  sortOrder: number;
}

export interface PreviousExperience {
  role: string;
  company: string;
  duration: string;
  description: string;
}

export interface Qualification {
  title: string;
  institution: string;
  year: string;
}

export interface Certification {
  name: string;
  issuer: string;
  year: string;
  credentialId: string;
}

export interface OfferedService {
  name: string;
  category: string;
  description: string;
  price: number;
  pricingType: 'fixed' | 'hourly' | 'starting_at' | 'quote';
}

export interface Provider {
  _id: string;
  userId: string;
  profilePhoto: { url: string };
  dateOfBirth?: string | null;
  businessName: string;
  professionalTitle: string;
  biography: string;
  experience: {
    years: number;
    summary: string;
    previousExperience: PreviousExperience[];
  };
  skills: string[];
  qualifications: Qualification[];
  certifications: Certification[];
  serviceCategories: string[];
  subcategories: string[];
  services: OfferedService[];
  pricing: {
    model: 'hourly' | 'fixed' | 'range' | 'quote';
    minRate: number;
    maxRate: number;
    currency: string;
  };
  availability: {
    days: string[];
    startTime: string;
    endTime: string;
    emergencyAvailable: boolean;
    notes: string;
  };
  location: {
    country: string;
    state: string;
    city: string;
    area: string;
    postalCode: string;
    serviceRadiusKm: number;
    address: string;
  };
  profileCompletion: number;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationDocument {
  _id: string;
  docType: DocumentType;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
  viewUrl: string;
}

export interface ReviewHistoryEntry {
  _id: string;
  action: 'submitted' | 'resubmitted' | 'under_review' | 'approved' | 'rejected' | 'info_requested';
  statusFrom: ApplicationStatus;
  statusTo: ApplicationStatus;
  reviewerName: string;
  remarks: string;
  internalNotes?: string;
  timestamp: string;
}

export interface Application {
  _id: string;
  status: ApplicationStatus;
  submittedAt?: string | null;
  resubmittedAt?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: { _id: string; name: string; email: string } | null;
  reviewRemarks: string;
  internalNotes?: string;
  documents: VerificationDocument[];
  reviewHistory: ReviewHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface ReadinessCheck {
  isReady: boolean;
  missing: string[];
}

export interface ProviderProfileBundle {
  user: User;
  provider: Provider;
  application: Application;
  completion: number;
  readiness: ReadinessCheck;
}

export interface NotificationItem {
  _id: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'application_update';
  isRead: boolean;
  metadata?: {
    applicationId?: string;
    status?: ApplicationStatus;
  };
  createdAt: string;
}

export interface AdminDashboardData {
  summary: {
    totalProviders: number;
    draftApplications: number;
    pendingApplications: number;
    underReviewApplications: number;
    approvedProviders: number;
    rejectedApplications: number;
  };
  charts: {
    statusDistribution: { status: ApplicationStatus; count: number }[];
    monthlyRegistrations: { month: string; registrations: number }[];
    categoryDistribution: { category: string; count: number }[];
    approvalTrends: { month: string; approved: number; rejected: number }[];
  };
  recentProviders: {
    providerId: string;
    applicationId: string;
    name: string;
    email: string;
    businessName: string;
    serviceCategories: string[];
    city: string;
    profileCompletion: number;
    profilePhotoUrl: string;
    status: ApplicationStatus;
    registeredAt: string;
  }[];
}

export interface AdminProviderListItem {
  providerId: string;
  applicationId: string;
  name: string;
  email: string;
  phone: string;
  businessName: string;
  professionalTitle: string;
  serviceCategories: string[];
  location: {
    city: string;
    state: string;
    country: string;
  };
  profilePhotoUrl: string;
  profileCompletion: number;
  documentCount: number;
  status: ApplicationStatus;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  registeredAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
