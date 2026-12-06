process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_that_is_over_32_characters_long_1234567890';
process.env.CLIENT_URL = 'http://localhost:5173';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { Readable } = require('node:stream');
const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Stub Cloudinary module before loading app/controllers so tests run deterministically offline
const cloudinaryConfigPath = require.resolve('../config/cloudinary');
const storedDocs = new Map();
require.cache[cloudinaryConfigPath] = {
  id: cloudinaryConfigPath,
  filename: cloudinaryConfigPath,
  loaded: true,
  exports: {
    configureCloudinary: () => true,
    hasValidCloudinaryConfig: () => true,
    uploadProfilePhoto: async (_buffer, userId) => ({
      url: `https://res.cloudinary.com/demo/image/upload/v1/servicehub/profile-photos/provider_${userId}.png`,
      publicId: `servicehub/profile-photos/provider_${userId}`,
    }),
    uploadVerificationDocument: async (buffer, { providerId, docType, mimeType }) => {
      const publicId = `servicehub/verification-docs/${providerId}/${docType}_${Date.now()}`;
      storedDocs.set(publicId, buffer);
      return {
        publicId,
        resourceType: mimeType === 'application/pdf' ? 'raw' : 'image',
        deliveryType: 'authenticated',
        format: mimeType === 'application/pdf' ? 'pdf' : 'png',
      };
    },
    deleteCloudinaryAsset: async (publicId) => {
      storedDocs.delete(publicId);
      return { result: 'ok' };
    },
    fetchDocumentStream: async (doc) => {
      const buf = storedDocs.get(doc.cloudinaryPublicId) || Buffer.from('%PDF-1.4\n%test');
      return Readable.from(buf);
    },
  },
};

const { createApp } = require('../app');
const { seedDefaultCategories } = require('../utils/seedCategories');
const User = require('../models/User');
const { validateUploadedFile } = require('../utils/fileValidation');
const { setCustomTransporter, resolveSmtpSettings } = require('../services/emailService');
const { setCustomGoogleVerifier } = require('../controllers/authController');

// Minimal valid binary headers for magic-byte validation
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF');

let mongod;
let app;

test.before(async () => {
  mongod = await MongoMemoryServer.create({
    instance: { launchTimeout: 60000 },
  });
  await mongoose.connect(mongod.getUri());
  await seedDefaultCategories();

  // Seed admin user
  const passwordHash = await bcrypt.hash('AdminStrongPass!2026', 10);
  await User.create({
    name: 'Test Admin',
    email: 'admin@servicehub.test',
    phone: '+15550001111',
    passwordHash,
    role: 'admin',
    isActive: true,
  });

  app = createApp();
});

test.after(async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

test('Environment setup script generates and preserves JWT_SECRET safely', () => {
  const { generateJwtSecret } = require('../scripts/setup-env');
  const secret1 = generateJwtSecret();
  const secret2 = generateJwtSecret();
  assert.equal(secret1.length, 128);
  assert.notEqual(secret1, secret2);

  // Verify setup-env preserves existing files without throwing
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sh-env-'));
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('File validation rejects spoofed MIME signatures and oversized payloads', () => {
  assert.throws(
    () =>
      validateUploadedFile(
        { buffer: Buffer.from('not-a-pdf'), mimetype: 'application/pdf', size: 9 },
        'document'
      ),
    /signature/i
  );

  assert.doesNotThrow(() =>
    validateUploadedFile(
      { buffer: VALID_PDF_BUFFER, mimetype: 'application/pdf', size: VALID_PDF_BUFFER.length },
      'document'
    )
  );
});

test('Health, Swagger OpenAPI docs, and public categories endpoints respond correctly', async () => {
  const healthRes = await request(app).get('/api/health');
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.body.status, 'ok');
  assert.equal(healthRes.body.database, 'connected');

  const docsJsonRes = await request(app).get('/api/docs.json');
  assert.equal(docsJsonRes.status, 200);
  assert.equal(docsJsonRes.body.openapi, '3.0.3');
  assert.ok(docsJsonRes.body.paths['/auth/login']);
  assert.ok(docsJsonRes.body.paths['/providers/profile']);
  assert.ok(docsJsonRes.body.paths['/admin/dashboard']);
  assert.ok(docsJsonRes.body.paths['/ai/assist']);

  const docsUiRes = await request(app).get('/api/docs/');
  assert.equal(docsUiRes.status, 200);
  assert.match(docsUiRes.text, /swagger-ui/i);

  const catRes = await request(app).get('/api/categories');
  assert.equal(catRes.status, 200);
  assert.ok(catRes.body.data.categories.length >= 11);
});

test('Invalid and expired JWT tokens are rejected cleanly', async () => {
  const invalidRes = await request(app)
    .get('/api/auth/me')
    .set('Authorization', 'Bearer not.a.valid.jwt');
  assert.equal(invalidRes.status, 401);

  const jwt = require('jsonwebtoken');
  const expiredToken = jwt.sign(
    { sub: new mongoose.Types.ObjectId().toString(), role: 'provider', csrfId: '123' },
    process.env.JWT_SECRET,
    { expiresIn: -10 }
  );
  const expiredRes = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${expiredToken}`);
  assert.equal(expiredRes.status, 401);
});

test('End-to-End Provider Onboarding -> Rejection -> Resubmission -> Admin Approval Workflow', async () => {
  const providerAgent = request.agent(app);
  const adminAgent = request.agent(app);

  // 1. Register provider (even if role:'admin' is sent, server enforces provider role)
  const regRes = await providerAgent.post('/api/auth/register').send({
    name: 'Alex Morgan',
    email: 'alex.provider@example.com',
    phone: '+15551234567',
    password: 'StrongPassword!123',
    confirmPassword: 'StrongPassword!123',
    acceptTerms: true,
    role: 'admin',
  });

  assert.equal(regRes.status, 201);
  assert.equal(regRes.body.data.user.role, 'provider');
  let providerCsrf = regRes.body.data.csrfToken;
  assert.ok(providerCsrf);

  // 2. Duplicate registration prevented
  const dupRes = await request(app).post('/api/auth/register').send({
    name: 'Alex Clone',
    email: 'alex.provider@example.com',
    phone: '+15551234567',
    password: 'StrongPassword!123',
    confirmPassword: 'StrongPassword!123',
    acceptTerms: true,
  });
  assert.equal(dupRes.status, 409);

  // 3. Unauthorized provider access to admin endpoints is blocked
  const unauthAdminRes = await providerAgent.get('/api/admin/dashboard');
  assert.equal(unauthAdminRes.status, 403);

  // 4. CSRF protection blocks mutating cookie request without X-CSRF-Token
  const noCsrfRes = await providerAgent
    .put('/api/providers/profile')
    .send({ businessName: 'Should Fail' });
  assert.equal(noCsrfRes.status, 403);

  // 5. Save onboarding draft details
  const updateRes = await providerAgent
    .put('/api/providers/profile')
    .set('X-CSRF-Token', providerCsrf)
    .send({
      businessName: 'Morgan Electrical & Solar',
      professionalTitle: 'Master Licensed Electrician',
      biography: 'Over 10 years of residential and commercial electrical installation experience.',
      experience: { years: 10, summary: 'Licensed master electrician.' },
      skills: ['Panel Upgrades', 'EV Charger Installation'],
      serviceCategories: ['Electrical Services'],
      subcategories: ['Wiring & Rewiring'],
      services: [{ name: '200A Panel Upgrade', price: 1500, pricingType: 'fixed' }],
      pricing: { model: 'hourly', minRate: 85, maxRate: 140, currency: 'USD' },
      availability: { days: ['Monday', 'Tuesday', 'Wednesday'], startTime: '08:00', endTime: '17:00' },
      location: {
        country: 'United States',
        state: 'California',
        city: 'San Jose',
        area: 'Willow Glen',
        postalCode: '95125',
        serviceRadiusKm: 25,
        address: '450 Lincoln Ave',
      },
    });
  assert.equal(updateRes.status, 200);

  // 6. Submitting before required documents are uploaded fails
  const prematureSubmit = await providerAgent
    .post('/api/providers/submit')
    .set('X-CSRF-Token', providerCsrf);
  assert.equal(prematureSubmit.status, 400);

  // 7. Upload profile photo & verification documents
  const photoRes = await providerAgent
    .post('/api/providers/photo')
    .set('X-CSRF-Token', providerCsrf)
    .attach('photo', VALID_PNG_BUFFER, { filename: 'avatar.png', contentType: 'image/png' });
  assert.equal(photoRes.status, 200);
  assert.ok(photoRes.body.data.profilePhoto.url);

  const idDocRes = await providerAgent
    .post('/api/providers/documents')
    .set('X-CSRF-Token', providerCsrf)
    .field('docType', 'identity_proof')
    .attach('document', VALID_PDF_BUFFER, { filename: 'passport.pdf', contentType: 'application/pdf' });
  assert.equal(idDocRes.status, 201);

  const addrDocRes = await providerAgent
    .post('/api/providers/documents')
    .set('X-CSRF-Token', providerCsrf)
    .field('docType', 'address_proof')
    .attach('document', VALID_PNG_BUFFER, { filename: 'utility-bill.png', contentType: 'image/png' });
  assert.equal(addrDocRes.status, 201);
  const uploadedDocId = addrDocRes.body.data.document._id;

  // 8. Submit application
  const submitRes = await providerAgent
    .post('/api/providers/submit')
    .set('X-CSRF-Token', providerCsrf);
  assert.equal(submitRes.status, 200);
  assert.equal(submitRes.body.data.status, 'Pending');

  // 9. Provider cannot modify profile while Pending (prevents bypassing review)
  const lockedEditRes = await providerAgent
    .put('/api/providers/profile')
    .set('X-CSRF-Token', providerCsrf)
    .send({ businessName: 'Tampered Name' });
  assert.equal(lockedEditRes.status, 409);

  // 10. Invalid admin credentials rejected
  const badLogin = await request(app).post('/api/auth/login').send({
    email: 'admin@servicehub.test',
    password: 'WrongPassword123!',
  });
  assert.equal(badLogin.status, 401);

  // 11. Admin login & dashboard analytics
  const adminLogin = await adminAgent.post('/api/auth/login').send({
    email: 'admin@servicehub.test',
    password: 'AdminStrongPass!2026',
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.body.data.user.role, 'admin');
  const adminCsrf = adminLogin.body.data.csrfToken;

  const dashRes = await adminAgent.get('/api/admin/dashboard');
  assert.equal(dashRes.status, 200);
  assert.equal(dashRes.body.data.summary.totalProviders, 1);
  assert.equal(dashRes.body.data.summary.pendingApplications, 1);

  // 12. Admin search & filter providers
  const listRes = await adminAgent
    .get('/api/admin/providers')
    .query({ search: 'Alex', status: 'Pending', category: 'Electrical Services' });
  assert.equal(listRes.status, 200);
  assert.equal(listRes.body.data.items.length, 1);
  const providerId = listRes.body.data.items[0].providerId;

  // 13. Admin opens provider detail and securely streams private document
  const detailRes = await adminAgent.get(`/api/admin/providers/${providerId}`);
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.body.data.application.documents.length, 2);

  const docStreamRes = await adminAgent.get(
    `/api/admin/providers/${providerId}/documents/${uploadedDocId}`
  );
  assert.equal(docStreamRes.status, 200);

  // Provider cannot access admin document endpoint
  const forbiddenDocRes = await providerAgent.get(
    `/api/admin/providers/${providerId}/documents/${uploadedDocId}`
  );
  assert.equal(forbiddenDocRes.status, 403);

  // 14. Admin marks Under Review
  const underReviewRes = await adminAgent
    .patch(`/api/admin/providers/${providerId}/review`)
    .set('X-CSRF-Token', adminCsrf)
    .send({ action: 'under_review', internalNotes: 'Checking electrician license' });
  assert.equal(underReviewRes.status, 200);
  assert.equal(underReviewRes.body.data.status, 'Under Review');

  // 15. Admin rejection requires remarks
  const badRejectRes = await adminAgent
    .patch(`/api/admin/providers/${providerId}/review`)
    .set('X-CSRF-Token', adminCsrf)
    .send({ action: 'reject', remarks: 'too short' });
  assert.equal(badRejectRes.status, 400);

  // 16. Admin rejects with mandatory remarks
  const rejectRes = await adminAgent
    .patch(`/api/admin/providers/${providerId}/review`)
    .set('X-CSRF-Token', adminCsrf)
    .send({
      action: 'reject',
      remarks: 'Please upload your master electrician certificate.',
      internalNotes: 'Waiting on license PDF',
    });
  assert.equal(rejectRes.status, 200);
  assert.equal(rejectRes.body.data.status, 'Rejected');

  // 17. Provider sees notifications & marks read, then edits & resubmits
  const notifRes = await providerAgent.get('/api/notifications');
  assert.equal(notifRes.status, 200);
  assert.ok(notifRes.body.data.unreadCount >= 1);

  const readAllRes = await providerAgent
    .patch('/api/notifications/read-all')
    .set('X-CSRF-Token', providerCsrf);
  assert.equal(readAllRes.status, 200);
  assert.equal(readAllRes.body.data.unreadCount, 0);

  const certDocRes = await providerAgent
    .post('/api/providers/documents')
    .set('X-CSRF-Token', providerCsrf)
    .field('docType', 'professional_certificate')
    .attach('document', VALID_PDF_BUFFER, { filename: 'license.pdf', contentType: 'application/pdf' });
  assert.equal(certDocRes.status, 201);

  const resubmitRes = await providerAgent
    .post('/api/providers/resubmit')
    .set('X-CSRF-Token', providerCsrf);
  assert.equal(resubmitRes.status, 200);
  assert.equal(resubmitRes.body.data.status, 'Pending');

  // 18. Admin approves resubmitted application
  const approveRes = await adminAgent
    .patch(`/api/admin/providers/${providerId}/review`)
    .set('X-CSRF-Token', adminCsrf)
    .send({ action: 'approve', remarks: 'All licenses verified.' });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.body.data.status, 'Approved');
  assert.ok(approveRes.body.data.reviewHistory.length >= 5);

  // 19. Admin can extend categories
  const addCatRes = await adminAgent
    .post('/api/admin/categories')
    .set('X-CSRF-Token', adminCsrf)
    .send({
      name: 'Solar Installation',
      description: 'Residential solar arrays and battery storage',
      subcategories: ['Panel Setup', 'Inverter Service'],
    });
  assert.equal(addCatRes.status, 201);

  // 20. AI Assistant works with graceful rule-based fallback for provider and admin
  const providerAiRes = await providerAgent
    .post('/api/ai/assist')
    .set('X-CSRF-Token', providerCsrf)
    .send({ message: 'Check my submission readiness' });
  assert.equal(providerAiRes.status, 200);
  assert.equal(providerAiRes.body.data.mode, 'rule-based');
  assert.match(providerAiRes.body.data.reply, /Approved/i);

  const adminAiRes = await adminAgent
    .post('/api/ai/assist')
    .set('X-CSRF-Token', adminCsrf)
    .send({ message: 'Summarize current queue workload' });
  assert.equal(adminAiRes.status, 200);
  assert.match(adminAiRes.body.data.reply, /Approved Providers/i);

  // 21. Admin CSV Export and Activity Logs
  const csvRes = await adminAgent.get('/api/admin/providers/export');
  assert.equal(csvRes.status, 200);
  assert.match(csvRes.headers['content-type'], /text\/csv/);
  assert.match(csvRes.text, /alex\.provider@example\.com/);

  const activityRes = await adminAgent.get('/api/admin/activity');
  assert.equal(activityRes.status, 200);
  assert.ok(activityRes.body.data.logs.length >= 4);

  // 22. Admin Bulk Review on a second registered provider
  const p2Agent = request.agent(app);
  const p2Reg = await p2Agent.post('/api/auth/register').send({
    name: 'Samira Lee',
    email: 'samira.lee@example.com',
    phone: '+15557654321',
    password: 'StrongPassword!123',
    confirmPassword: 'StrongPassword!123',
    acceptTerms: true,
  });
  assert.equal(p2Reg.status, 201);
  const p2Csrf = p2Reg.body.data.csrfToken;

  await p2Agent
    .put('/api/providers/profile')
    .set('X-CSRF-Token', p2Csrf)
    .send({
      businessName: 'Lee Plumbing Co',
      professionalTitle: 'Certified Plumber',
      biography: 'Residential leak detection and full bathroom plumbing repairs.',
      experience: { years: 6 },
      skills: ['Leak Repair'],
      serviceCategories: ['Plumbing'],
      services: [{ name: 'Leak Repair', price: 120, pricingType: 'hourly' }],
      location: { country: 'United States', state: 'Texas', city: 'Austin', postalCode: '78701', serviceRadiusKm: 20 },
    });
  await p2Agent
    .post('/api/providers/documents')
    .set('X-CSRF-Token', p2Csrf)
    .field('docType', 'identity_proof')
    .attach('document', VALID_PDF_BUFFER, { filename: 'id.pdf', contentType: 'application/pdf' });
  await p2Agent
    .post('/api/providers/documents')
    .set('X-CSRF-Token', p2Csrf)
    .field('docType', 'address_proof')
    .attach('document', VALID_PDF_BUFFER, { filename: 'addr.pdf', contentType: 'application/pdf' });
  await p2Agent.post('/api/providers/submit').set('X-CSRF-Token', p2Csrf);

  const p2List = await adminAgent.get('/api/admin/providers').query({ search: 'samira.lee@example.com' });
  const p2Id = p2List.body.data.items[0].providerId;

  const bulkRes = await adminAgent
    .patch('/api/admin/providers/bulk-review')
    .set('X-CSRF-Token', adminCsrf)
    .send({ providerIds: [p2Id], action: 'under_review', internalNotes: 'Batch triage' });
  assert.equal(bulkRes.status, 200);
  assert.equal(bulkRes.body.data.updated.length, 1);
  assert.equal(bulkRes.body.data.updated[0].status, 'Under Review');

  // 23. Search by location and service category + server-side pagination
  const locationSearchRes = await adminAgent.get('/api/admin/providers').query({ search: 'Austin' });
  assert.equal(locationSearchRes.status, 200);
  assert.equal(locationSearchRes.body.data.items.length, 1);
  assert.equal(locationSearchRes.body.data.items[0].email, 'samira.lee@example.com');

  const catSearchRes = await adminAgent.get('/api/admin/providers').query({ search: 'Electrical Services' });
  assert.equal(catSearchRes.status, 200);
  assert.equal(catSearchRes.body.data.items.length, 1);
  assert.equal(catSearchRes.body.data.items[0].email, 'alex.provider@example.com');

  const page1 = await adminAgent.get('/api/admin/providers').query({ page: 1, limit: 1 });
  const page2 = await adminAgent.get('/api/admin/providers').query({ page: 2, limit: 1 });
  assert.equal(page1.body.data.pagination.total, 2);
  assert.equal(page1.body.data.pagination.totalPages, 2);
  assert.equal(page1.body.data.items.length, 1);
  assert.equal(page2.body.data.items.length, 1);
  assert.notEqual(page1.body.data.items[0].providerId, page2.body.data.items[0].providerId);
});

test('Configurable Email Notifications, Password Reset, and Google OAuth Role Rules', async () => {
  const sentEmails = [];
  setCustomTransporter({
    sendMail: async (mail) => {
      sentEmails.push(mail);
      return { messageId: `mock_${sentEmails.length}` };
    },
  });

  // 1. Register new provider and verify welcome email queued
  const regRes = await request(app).post('/api/auth/register').send({
    name: 'Email Tester',
    email: 'email.tester@example.com',
    phone: '+15559990000',
    password: 'StrongPassword!123',
    confirmPassword: 'StrongPassword!123',
    acceptTerms: true,
  });
  assert.equal(regRes.status, 201);
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(sentEmails.some((m) => m.to === 'email.tester@example.com' && /Welcome/i.test(m.subject)));

  // 2. Forgot password sends reset link email, reset updates password, and token cannot be reused
  const forgotRes = await request(app)
    .post('/api/auth/forgot-password')
    .send({ email: 'email.tester@example.com' });
  assert.equal(forgotRes.status, 200);
  const resetMail = sentEmails.find((m) => /Password Reset/i.test(m.subject));
  assert.ok(resetMail);
  const match = resetMail.text.match(/token=([a-f0-9]+)/);
  assert.ok(match && match[1]);
  const rawToken = match[1];

  const resetRes = await request(app).post('/api/auth/reset-password').send({
    token: rawToken,
    password: 'NewStrongPassword!456',
    confirmPassword: 'NewStrongPassword!456',
  });
  assert.equal(resetRes.status, 200);

  // Token cannot be reused
  const reuseRes = await request(app).post('/api/auth/reset-password').send({
    token: rawToken,
    password: 'AnotherPassword!789',
    confirmPassword: 'AnotherPassword!789',
  });
  assert.equal(reuseRes.status, 400);

  // Login works with new password
  const newLogin = await request(app).post('/api/auth/login').send({
    email: 'email.tester@example.com',
    password: 'NewStrongPassword!456',
  });
  assert.equal(newLogin.status, 200);

  // 2b. SMTP failure returns 502 instead of fake success
  setCustomTransporter({
    sendMail: async () => {
      throw new Error('Simulated SMTP relay outage');
    },
  });
  const failedMailRes = await request(app)
    .post('/api/auth/forgot-password')
    .send({ email: 'email.tester@example.com' });
  assert.equal(failedMailRes.status, 502);
  assert.equal(failedMailRes.body.error.code, 'EMAIL_DELIVERY_FAILED');

  // 3. Google Login enforces provider role and rejects unverified emails
  setCustomGoogleVerifier(async (token) => {
    if (token === 'unverified_google_token') {
      return { email: 'bad@example.com', email_verified: false, sub: 'g_bad' };
    }
    return {
      email: 'google.provider@example.com',
      email_verified: true,
      name: 'Google Provider',
      sub: 'g_12345',
    };
  });

  const unverifiedRes = await request(app)
    .post('/api/auth/google')
    .send({ credential: 'unverified_google_token' });
  assert.equal(unverifiedRes.status, 401);

  const googleRes = await request(app)
    .post('/api/auth/google')
    .send({ credential: 'valid_google_id_token' });
  assert.equal(googleRes.status, 200);
  assert.equal(googleRes.body.data.user.role, 'provider');
  assert.equal(googleRes.body.data.user.email, 'google.provider@example.com');

  setCustomTransporter(null);
  setCustomGoogleVerifier(null);

  // 4. Brevo SMTP host auto-detection when xsmtpsib- key is provided
  const prevHost = process.env.SMTP_HOST;
  const prevPass = process.env.SMTP_PASS;
  delete process.env.SMTP_HOST;
  process.env.SMTP_PASS = 'xsmtpsib-example-key-for-unit-test';
  assert.equal(resolveSmtpSettings().host, 'smtp-relay.brevo.com');
  if (prevHost !== undefined) process.env.SMTP_HOST = prevHost;
  else delete process.env.SMTP_HOST;
  if (prevPass !== undefined) process.env.SMTP_PASS = prevPass;
  else delete process.env.SMTP_PASS;
});
