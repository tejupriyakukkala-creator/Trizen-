const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SERVER_DIR = path.resolve(__dirname, '..');
const CLIENT_DIR = path.resolve(SERVER_DIR, '..', 'frontend');
const SERVER_ENV_PATH = path.join(SERVER_DIR, '.env');
const SERVER_EXAMPLE_PATH = path.join(SERVER_DIR, '.env.example');
const CLIENT_ENV_PATH = path.join(CLIENT_DIR, '.env');
const CLIENT_EXAMPLE_PATH = path.join(CLIENT_DIR, '.env.example');

const DEFAULT_SERVER_ENV = [
  'PORT=5000',
  'NODE_ENV=development',
  'MONGO_URI=mongodb+srv://<db_username>:<db_password>@cluster0.jwpjeec.mongodb.net/servicehub?retryWrites=true&w=majority',
  'JWT_SECRET=',
  'JWT_EXPIRES_IN=7d',
  'CLIENT_URL=http://localhost:5173',
  'CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name',
  'CLOUDINARY_API_KEY=your_cloudinary_api_key',
  'CLOUDINARY_API_SECRET=your_cloudinary_api_secret',
  'ADMIN_NAME=ServiceHub Administrator',
  'ADMIN_EMAIL=admin@servicehub.example',
  'ADMIN_PASSWORD=ReplaceWithStrongAdminPassword!123',
  'ADMIN_PHONE=+10000000000',
  '',
].join('\n');

function generateJwtSecret() {
  return crypto.randomBytes(64).toString('hex');
}

function parseEnvLines(content) {
  return content.split(/\r?\n/);
}

function ensureServerEnv() {
  let created = false;
  if (!fs.existsSync(SERVER_ENV_PATH)) {
    const initialContent = fs.existsSync(SERVER_EXAMPLE_PATH)
      ? fs.readFileSync(SERVER_EXAMPLE_PATH, 'utf8')
      : DEFAULT_SERVER_ENV;
    fs.writeFileSync(SERVER_ENV_PATH, initialContent, { encoding: 'utf8', mode: 0o600 });
    created = true;
    console.log('[setup] Created backend/.env from template.');
  }

  const raw = fs.readFileSync(SERVER_ENV_PATH, 'utf8');
  const lines = parseEnvLines(raw);

  let foundJwtLine = false;
  let updatedJwt = false;

  const updatedLines = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      return line;
    }

    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) {
      return line;
    }

    const key = line.slice(0, eqIndex).trim();
    if (key !== 'JWT_SECRET') {
      return line;
    }

    foundJwtLine = true;
    const rawValue = line.slice(eqIndex + 1).trim();
    const unquoted = rawValue.replace(/^["']|["']$/g, '').trim();

    if (!unquoted) {
      updatedJwt = true;
      return `JWT_SECRET=${generateJwtSecret()}`;
    }

    return line;
  });

  if (!foundJwtLine) {
    updatedJwt = true;
    if (updatedLines.length > 0 && updatedLines[updatedLines.length - 1] !== '') {
      updatedLines.push('');
    }
    updatedLines.push(`JWT_SECRET=${generateJwtSecret()}`);
  }

  if (updatedJwt || created) {
    const output = updatedLines.join('\n').replace(/\n*$/, '\n');
    fs.writeFileSync(SERVER_ENV_PATH, output, { encoding: 'utf8', mode: 0o600 });
  }

  if (updatedJwt) {
    console.log('[setup] Generated and persisted a secure 512-bit JWT_SECRET in backend/.env (value hidden).');
  } else {
    console.log('[setup] Existing JWT_SECRET detected in backend/.env; preserved without changes.');
  }
}

function ensureClientEnv() {
  if (!fs.existsSync(CLIENT_DIR)) {
    return;
  }

  if (!fs.existsSync(CLIENT_ENV_PATH)) {
    const content = fs.existsSync(CLIENT_EXAMPLE_PATH)
      ? fs.readFileSync(CLIENT_EXAMPLE_PATH, 'utf8')
      : 'VITE_API_URL=http://localhost:5000/api\n';
    fs.writeFileSync(CLIENT_ENV_PATH, content, { encoding: 'utf8' });
    console.log('[setup] Created frontend/.env from template.');
  } else {
    console.log('[setup] Existing frontend/.env detected; preserved without changes.');
  }
}

function runSetup() {
  ensureServerEnv();
  ensureClientEnv();
  console.log('[setup] Environment setup complete.');
}

if (require.main === module) {
  try {
    runSetup();
  } catch (err) {
    console.error('[setup] Failed to configure environment:', err.message);
    process.exit(1);
  }
}

module.exports = { runSetup, generateJwtSecret };
