const nodemailer = require('nodemailer');

let customTransporter = null;
let cachedTransporter = null;

function isSmtpConfigured() {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
  return Boolean(
    SMTP_HOST &&
      SMTP_USER &&
      SMTP_PASS &&
      !SMTP_HOST.startsWith('your_') &&
      !SMTP_USER.startsWith('your_')
  );
}

function getTransporter() {
  if (customTransporter) return customTransporter;
  if (cachedTransporter) return cachedTransporter;
  if (!isSmtpConfigured()) return null;

  const port = parseInt(process.env.SMTP_PORT, 10) || 587;
  cachedTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return cachedTransporter;
}

function setCustomTransporter(transporter) {
  customTransporter = transporter;
}

async function sendEmail({ to, subject, text, html }) {
  const transporter = getTransporter();
  if (!transporter || !to) {
    return { sent: false, reason: 'smtp_not_configured' };
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@servicehub.local';
  try {
    const info = await transporter.sendMail({
      from: `"ServiceHub" <${from}>`,
      to,
      subject,
      text,
      html,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.warn(`[email] Delivery skipped/failed for ${to}: ${err.message}`);
    return { sent: false, reason: err.message };
  }
}

async function sendRegistrationEmail(user) {
  return sendEmail({
    to: user.email,
    subject: 'Welcome to ServiceHub — Provider Account Created',
    text: `Hi ${user.name},\n\nYour ServiceHub provider account has been created. Log in to complete your onboarding profile and upload verification documents.\n\nRegards,\nServiceHub Team`,
    html: `<p>Hi <strong>${user.name}</strong>,</p><p>Your ServiceHub provider account is ready. Complete your multi-step onboarding profile and upload verification documents to submit your application.</p>`,
  });
}

async function sendSubmissionEmail(user, isResubmission = false) {
  const actionLabel = isResubmission ? 'resubmitted' : 'submitted';
  return sendEmail({
    to: user.email,
    subject: `ServiceHub Application ${isResubmission ? 'Resubmitted' : 'Submitted'}`,
    text: `Hi ${user.name},\n\nYour provider application has been ${actionLabel} and is now Pending administrator review.\n\nRegards,\nServiceHub Team`,
    html: `<p>Hi <strong>${user.name}</strong>,</p><p>Your provider application has been <strong>${actionLabel}</strong> and is currently awaiting administrator review.</p>`,
  });
}

async function sendStatusUpdateEmail(user, status, remarks = '') {
  const subjectMap = {
    'Under Review': 'ServiceHub Application is Now Under Review',
    Approved: 'Congratulations! Your ServiceHub Application is Approved',
    Rejected: 'ServiceHub Application Requires Updates',
  };
  const subject = subjectMap[status] || `ServiceHub Application Status: ${status}`;
  const remarkLine = remarks ? `\n\nReviewer Remarks:\n${remarks}` : '';
  return sendEmail({
    to: user.email,
    subject,
    text: `Hi ${user.name},\n\nYour ServiceHub application status has changed to: ${status}.${remarkLine}\n\nRegards,\nServiceHub Team`,
    html: `<p>Hi <strong>${user.name}</strong>,</p><p>Your ServiceHub application status is now: <strong>${status}</strong>.</p>${
      remarks ? `<p><strong>Reviewer Remarks:</strong> ${remarks}</p>` : ''
    }`,
  });
}

async function sendPasswordResetEmail(user, resetUrl) {
  const result = await sendEmail({
    to: user.email,
    subject: 'ServiceHub — Password Reset Request',
    text: `Hi ${user.name},\n\nUse the following link within 15 minutes to reset your ServiceHub password:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `<p>Hi <strong>${user.name}</strong>,</p><p>Click the link below within 15 minutes to reset your ServiceHub password:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
  });

  if (!result.sent && process.env.NODE_ENV === 'development') {
    console.log(`[email:dev] SMTP is not configured. Local password reset link for ${user.email}: ${resetUrl}`);
  }

  return result;
}

module.exports = {
  isSmtpConfigured,
  setCustomTransporter,
  sendEmail,
  sendRegistrationEmail,
  sendSubmissionEmail,
  sendStatusUpdateEmail,
  sendPasswordResetEmail,
};
