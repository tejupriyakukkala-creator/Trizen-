const nodemailer = require('nodemailer');

let customTransporter = null;
let cachedTransporter = null;
let cachedKey = '';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveSmtpSettings() {
  const pass = (process.env.SMTP_PASS || '').trim();
  const isBrevoKey = pass.startsWith('xsmtpsib-');
  const host = (process.env.SMTP_HOST || (isBrevoKey ? 'smtp-relay.brevo.com' : '')).trim();
  const port = parseInt(process.env.SMTP_PORT, 10) || 587;
  const user = (process.env.SMTP_USER || '').trim();
  const from = (
    process.env.SMTP_FROM ||
    process.env.EMAIL_FROM ||
    user ||
    'no-reply@servicehub.example'
  ).trim();

  return { host, port, user, pass, from };
}

function isSmtpConfigured() {
  const { host, user, pass } = resolveSmtpSettings();
  return Boolean(
    host &&
      user &&
      pass &&
      !host.startsWith('your_') &&
      !user.startsWith('your_') &&
      !pass.startsWith('your_')
  );
}

function getTransporter() {
  if (customTransporter) return customTransporter;
  if (!isSmtpConfigured()) return null;

  const { host, port, user, pass } = resolveSmtpSettings();
  const cacheFingerprint = `${host}:${port}:${user}:${pass.length}`;
  if (cachedTransporter && cachedKey === cacheFingerprint) {
    return cachedTransporter;
  }

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  cachedKey = cacheFingerprint;

  return cachedTransporter;
}

function setCustomTransporter(transporter) {
  customTransporter = transporter;
}

function resetCachedTransporter() {
  cachedTransporter = null;
  cachedKey = '';
}

async function verifySmtpConnection() {
  const transporter = getTransporter();
  if (!transporter) {
    return { verified: false, reason: 'smtp_not_configured' };
  }
  try {
    await transporter.verify();
    return { verified: true, host: resolveSmtpSettings().host };
  } catch (err) {
    return { verified: false, reason: err.message };
  }
}

async function sendEmail({ to, subject, text, html }) {
  const transporter = getTransporter();
  if (!transporter || !to) {
    return { sent: false, reason: 'smtp_not_configured' };
  }

  const { host, port, from } = resolveSmtpSettings();
  if (process.env.NODE_ENV !== 'test') {
    console.log(`[email] Dispatching "${subject}" to ${to} from ${from} via ${host}:${port}`);
  }

  try {
    const info = await transporter.sendMail({
      from: `"ServiceHub" <${from}>`,
      to,
      subject,
      text,
      html,
    });

    if (Array.isArray(info.rejected) && info.rejected.length > 0) {
      console.error(`[email] Recipient rejected by SMTP server for ${to}`);
      return { sent: false, reason: 'recipient_rejected' };
    }

    if (process.env.NODE_ENV !== 'test') {
      console.log(
        `[email] Dispatched "${subject}" to ${to} (messageId: ${info.messageId}, response: ${
          info.response || 'accepted'
        })`
      );
    }

    return { sent: true, messageId: info.messageId, response: info.response };
  } catch (err) {
    console.error(`[email] SMTP delivery failed for ${to}: ${err.message}`);
    return { sent: false, reason: err.message };
  }
}

async function sendRegistrationEmail(user) {
  const safeName = escapeHtml(user.name);
  return sendEmail({
    to: user.email,
    subject: 'Welcome to ServiceHub — Provider Account Created',
    text: `Hi ${user.name},\n\nYour ServiceHub provider account has been created. Log in to complete your onboarding profile and upload verification documents.\n\nRegards,\nServiceHub Team`,
    html: `<div style="font-family:sans-serif;line-height:1.6"><h2>Welcome to ServiceHub</h2><p>Hi <strong>${safeName}</strong>,</p><p>Your ServiceHub provider account is ready. Complete your multi-step onboarding profile and upload verification documents to submit your application.</p></div>`,
  });
}

async function sendSubmissionEmail(user, isResubmission = false) {
  const safeName = escapeHtml(user.name);
  const actionLabel = isResubmission ? 'resubmitted' : 'submitted';
  return sendEmail({
    to: user.email,
    subject: `ServiceHub Application ${isResubmission ? 'Resubmitted' : 'Submitted'}`,
    text: `Hi ${user.name},\n\nYour provider application has been ${actionLabel} and is now Pending administrator review.\n\nRegards,\nServiceHub Team`,
    html: `<div style="font-family:sans-serif;line-height:1.6"><p>Hi <strong>${safeName}</strong>,</p><p>Your provider application has been <strong>${actionLabel}</strong> and is currently awaiting administrator review.</p></div>`,
  });
}

async function sendStatusUpdateEmail(user, status, remarks = '') {
  const safeName = escapeHtml(user.name);
  const safeStatus = escapeHtml(status);
  const safeRemarks = escapeHtml(remarks);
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
    html: `<div style="font-family:sans-serif;line-height:1.6"><p>Hi <strong>${safeName}</strong>,</p><p>Your ServiceHub application status is now: <strong>${safeStatus}</strong>.</p>${
      remarks ? `<p><strong>Reviewer Remarks:</strong> ${safeRemarks}</p>` : ''
    }</div>`,
  });
}

async function sendPasswordResetEmail(user, resetUrl) {
  const safeName = escapeHtml(user.name);
  const safeUrl = escapeHtml(resetUrl);
  return sendEmail({
    to: user.email,
    subject: 'ServiceHub — Password Reset Request',
    text: `Hi ${user.name},\n\nUse the following link within 15 minutes to reset your ServiceHub password:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `<div style="font-family:sans-serif;line-height:1.6"><h2>Reset Your ServiceHub Password</h2><p>Hi <strong>${safeName}</strong>,</p><p>Click the button below within 15 minutes to set a new password for your ServiceHub account:</p><p><a href="${safeUrl}" style="display:inline-block;padding:10px 18px;background:#4f46e5;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">Reset Password</a></p><p>Or copy and paste this link into your browser:<br />${safeUrl}</p><p>If you did not request a password reset, you can safely ignore this email.</p></div>`,
  });
}

module.exports = {
  resolveSmtpSettings,
  isSmtpConfigured,
  setCustomTransporter,
  resetCachedTransporter,
  verifySmtpConnection,
  sendEmail,
  sendRegistrationEmail,
  sendSubmissionEmail,
  sendStatusUpdateEmail,
  sendPasswordResetEmail,
};
