const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const { connectDB } = require('./config/db');
const { configureCloudinary, hasValidCloudinaryConfig } = require('./config/cloudinary');
const { isSmtpConfigured, resolveSmtpSettings } = require('./services/emailService');
const { seedDefaultCategories } = require('./utils/seedCategories');
const { createApp } = require('./app');

function validateStartupConfig() {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.trim().length < 32) {
    console.error(
      '[startup] FATAL: JWT_SECRET is missing or too short in backend/.env. Run `npm run setup` to generate a secure secret before starting the server.'
    );
    process.exit(1);
  }
}

async function startServer() {
  validateStartupConfig();

  if (hasValidCloudinaryConfig()) {
    configureCloudinary();
    console.log('[cloudinary] Cloudinary configured.');
  } else {
    console.warn(
      '[cloudinary] Warning: Cloudinary credentials are missing or placeholders. File uploads will fail until valid credentials are set in backend/.env.'
    );
  }

  if (isSmtpConfigured()) {
    console.log(`[email] SMTP email notifications enabled (${resolveSmtpSettings().host}).`);
  } else {
    console.log('[email] SMTP email notifications inactive (set SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/.env to enable).');
  }

  await connectDB();
  await seedDefaultCategories();

  const app = createApp();
  const port = parseInt(process.env.PORT, 10) || 5000;

  const server = app.listen(port, () => {
    console.log(`[server] ServiceHub API listening on port ${port} (${process.env.NODE_ENV || 'development'})`);
  });

  const shutdown = (signal) => {
    console.log(`[server] Received ${signal}, shutting down gracefully...`);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[startup] Fatal server startup failure:', err.message);
  process.exit(1);
});
