function calculateProfileCompletion(user, provider, application) {
  const checks = [
    // Personal (20%)
    Boolean(user?.name && user?.email && user?.phone),
    Boolean(provider?.profilePhoto?.url),
    // Professional (25%)
    Boolean(provider?.businessName && provider?.professionalTitle),
    Boolean(provider?.biography && provider.biography.trim().length >= 30),
    Boolean(provider?.skills && provider.skills.length > 0),
    // Service (20%)
    Boolean(provider?.serviceCategories && provider.serviceCategories.length > 0),
    Boolean(provider?.services && provider.services.length > 0),
    Boolean(provider?.availability?.days && provider.availability.days.length > 0),
    // Location (15%)
    Boolean(
      provider?.location?.country &&
        provider?.location?.state &&
        provider?.location?.city &&
        provider?.location?.postalCode
    ),
    // Verification documents (20%)
    Boolean(application?.documents?.some((d) => d.docType === 'identity_proof')),
    Boolean(application?.documents?.some((d) => d.docType === 'address_proof')),
  ];

  const completed = checks.filter(Boolean).length;
  return Math.round((completed / checks.length) * 100);
}

function validateSubmissionReadiness(user, provider, application) {
  const missing = [];

  if (!user?.name || !user?.phone) {
    missing.push('Personal name and phone number');
  }
  if (!provider?.businessName?.trim()) {
    missing.push('Business or service provider name');
  }
  if (!provider?.professionalTitle?.trim()) {
    missing.push('Professional title');
  }
  if (!provider?.biography || provider.biography.trim().length < 20) {
    missing.push('Short biography (at least 20 characters)');
  }
  if (provider?.experience?.years === undefined || provider?.experience?.years === null) {
    missing.push('Years of experience');
  }
  if (!provider?.skills || provider.skills.length === 0) {
    missing.push('At least one skill');
  }
  if (!provider?.serviceCategories || provider.serviceCategories.length === 0) {
    missing.push('At least one service category');
  }
  if (!provider?.services || provider.services.length === 0) {
    missing.push('At least one offered service');
  }
  if (
    !provider?.location?.country?.trim() ||
    !provider?.location?.state?.trim() ||
    !provider?.location?.city?.trim() ||
    !provider?.location?.postalCode?.trim()
  ) {
    missing.push('Complete location details (country, state, city, postal code)');
  }

  const docs = application?.documents || [];
  if (!docs.some((d) => d.docType === 'identity_proof')) {
    missing.push('Identity proof document');
  }
  if (!docs.some((d) => d.docType === 'address_proof')) {
    missing.push('Address proof document');
  }

  return {
    isReady: missing.length === 0,
    missing,
  };
}

module.exports = {
  calculateProfileCompletion,
  validateSubmissionReadiness,
};
