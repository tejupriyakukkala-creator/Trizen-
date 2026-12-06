const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const Provider = require('../models/Provider');
const Application = require('../models/Application');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { runInTransaction } = require('../utils/transaction');
const { createNotification } = require('../services/notificationService');
const { sendRegistrationEmail, sendPasswordResetEmail, isSmtpConfigured } = require('../services/emailService');
const { calculateProfileCompletion } = require('../utils/profileCompletion');
const {
  signAuthSession,
  setAuthCookie,
  clearAuthCookie,
  deriveCsrfToken,
} = require('../middleware/auth');

const register = asyncHandler(async (req, res) => {
  const { name, email, phone, password } = req.validatedBody;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email address already exists.', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const created = await runInTransaction(async (session) => {
    const opts = session ? { session } : {};
    const [user] = await User.create(
      [
        {
          name,
          email,
          phone,
          passwordHash,
          role: 'provider', // Never allow self-registration as admin
          isActive: true,
        },
      ],
      opts
    );

    const [provider] = await Provider.create(
      [
        {
          userId: user._id,
          profileCompletion: 0,
        },
      ],
      opts
    );

    const [application] = await Application.create(
      [
        {
          providerId: provider._id,
          userId: user._id,
          status: 'Draft',
        },
      ],
      opts
    );

    provider.profileCompletion = calculateProfileCompletion(user, provider, application);
    await provider.save(opts);

    await createNotification(
      {
        userId: user._id,
        title: 'Welcome to ServiceHub',
        message:
          'Your provider account is ready. Complete your multi-step onboarding profile and upload verification documents to submit your application.',
        type: 'info',
        metadata: { applicationId: application._id, status: application.status },
      },
      session
    );

    return { user, provider, application };
  });

  const { token, csrfToken } = signAuthSession(created.user);
  setAuthCookie(res, token);

  sendRegistrationEmail(created.user).catch(() => {});

  res.status(201).json({
    success: true,
    message: 'Registration successful. Welcome to ServiceHub!',
    data: {
      user: created.user.toSafeJSON(),
      csrfToken,
    },
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.validatedBody;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact support.', 403, 'ACCOUNT_INACTIVE');
  }

  if (!user.passwordHash) {
    throw new AppError(
      'This account uses Google Sign-In. Please continue with Google or reset your password.',
      401,
      'INVALID_CREDENTIALS'
    );
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const { token, csrfToken } = signAuthSession(user);
  setAuthCookie(res, token);

  res.status(200).json({
    success: true,
    message: 'Signed in successfully.',
    data: {
      user: user.toSafeJSON(),
      csrfToken,
    },
  });
});

const logout = asyncHandler(async (req, res) => {
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    message: 'Signed out successfully.',
  });
});

const me = asyncHandler(async (req, res) => {
  const csrfToken = req.auth?.csrfId ? deriveCsrfToken(req.auth.csrfId) : undefined;
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeJSON(),
      csrfToken,
    },
  });
});

let customGoogleVerifier = null;

function setCustomGoogleVerifier(fn) {
  customGoogleVerifier = fn;
}

async function verifyGoogleIdToken(credential) {
  if (customGoogleVerifier) {
    return customGoogleVerifier(credential);
  }
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId || clientId.startsWith('your_')) {
    throw new AppError(
      'Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID in backend/.env.',
      503,
      'GOOGLE_OAUTH_NOT_CONFIGURED'
    );
  }
  const client = new OAuth2Client(clientId);
  const ticket = await client.verifyIdToken({
    idToken: credential,
    audience: clientId,
  });
  return ticket.getPayload();
}

const googleLogin = asyncHandler(async (req, res) => {
  const { credential } = req.validatedBody;
  let payload;
  try {
    payload = await verifyGoogleIdToken(credential);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('Invalid Google sign-in token.', 401, 'INVALID_GOOGLE_TOKEN');
  }

  if (!payload?.email || !payload.email_verified) {
    throw new AppError('Google account email is missing or unverified.', 401, 'UNVERIFIED_GOOGLE_EMAIL');
  }

  const email = payload.email.toLowerCase();
  let user = await User.findOne({ email });

  if (user) {
    if (!user.isActive) {
      throw new AppError('Your account has been deactivated. Contact support.', 403, 'ACCOUNT_INACTIVE');
    }
    if (!user.googleId) {
      user.googleId = payload.sub || '';
      await user.save();
    }
  } else {
    user = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const [createdUser] = await User.create(
        [
          {
            name: payload.name || email.split('@')[0],
            email,
            phone: '',
            passwordHash: '',
            authProvider: 'google',
            googleId: payload.sub || '',
            role: 'provider', // Never allow self-registration as admin via Google OAuth
            isActive: true,
          },
        ],
        opts
      );

      const [provider] = await Provider.create([{ userId: createdUser._id, profileCompletion: 0 }], opts);
      const [application] = await Application.create(
        [{ providerId: provider._id, userId: createdUser._id, status: 'Draft' }],
        opts
      );

      provider.profileCompletion = calculateProfileCompletion(createdUser, provider, application);
      await provider.save(opts);

      await createNotification(
        {
          userId: createdUser._id,
          title: 'Welcome to ServiceHub',
          message:
            'Your provider account is ready via Google Sign-In. Complete your onboarding profile and phone number to submit your application.',
          type: 'info',
          metadata: { applicationId: application._id, status: application.status },
        },
        session
      );

      return createdUser;
    });

    sendRegistrationEmail(user).catch(() => {});
  }

  const { token, csrfToken } = signAuthSession(user);
  setAuthCookie(res, token);

  res.status(200).json({
    success: true,
    message: 'Signed in with Google successfully.',
    data: {
      user: user.toSafeJSON(),
      csrfToken,
    },
  });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.validatedBody;
  if (process.env.NODE_ENV === 'development') {
    console.log(`[auth:dev] POST /api/auth/forgot-password received for ${email}`);
  }

  const user = await User.findOne({ email });
  const isEligibleUser = Boolean(user && user.isActive);

  if (process.env.NODE_ENV === 'development') {
    console.log(`[auth:dev] forgot-password user lookup for ${email}: found=${isEligibleUser}`);
  }

  let emailSent = false;
  if (isEligibleUser) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    const baseUrl = (process.env.CLIENT_URL || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '');
    const resetUrl = `${baseUrl}/reset-password?token=${rawToken}`;

    const delivery = await sendPasswordResetEmail(user, resetUrl);
    emailSent = Boolean(delivery?.sent);

    if (!emailSent && delivery?.reason !== 'smtp_not_configured') {
      user.resetPasswordTokenHash = '';
      user.resetPasswordExpiresAt = null;
      await user.save();
      throw new AppError(
        'Unable to send password reset email right now. Please verify SMTP settings or try again later.',
        502,
        'EMAIL_DELIVERY_FAILED'
      );
    }
  }

  // Always return generic response when user does not exist or SMTP is not configured
  res.status(200).json({
    success: true,
    message: 'If an account matches that email, password reset instructions have been sent.',
    data: {
      smtpConfigured: isSmtpConfigured() || emailSent,
    },
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.validatedBody;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
  }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

  if (!user || !user.isActive) {
    throw new AppError('Password reset token is invalid or has expired.', 400, 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await bcrypt.hash(password, 12);
  user.resetPasswordTokenHash = '';
  user.resetPasswordExpiresAt = null;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Your password has been reset successfully. Please sign in.',
  });
});

module.exports = {
  register,
  login,
  googleLogin,
  forgotPassword,
  resetPassword,
  logout,
  me,
  setCustomGoogleVerifier,
};
