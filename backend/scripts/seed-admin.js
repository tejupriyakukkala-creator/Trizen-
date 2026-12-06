const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const User = require('../models/User');

async function seedAdmin() {
  const name = process.env.ADMIN_NAME || 'ServiceHub Administrator';
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const phone = process.env.ADMIN_PHONE || '+10000000000';

  if (!email || !password || password.includes('ReplaceWith')) {
    throw new Error(
      'ADMIN_EMAIL and a strong ADMIN_PASSWORD must be set in backend/.env before seeding the administrator account.'
    );
  }

  if (password.length < 10) {
    throw new Error('ADMIN_PASSWORD must be at least 10 characters long.');
  }

  await connectDB();

  const existing = await User.findOne({ email });
  const passwordHash = await bcrypt.hash(password, 12);

  if (existing) {
    if (existing.role !== 'admin') {
      throw new Error(`Account with email ${email} already exists with role '${existing.role}'.`);
    }
    existing.name = name;
    existing.phone = phone;
    existing.passwordHash = passwordHash;
    existing.isActive = true;
    await existing.save();
    console.log(`[seed-admin] Updated administrator account for ${email}.`);
  } else {
    await User.create({
      name,
      email,
      phone,
      passwordHash,
      role: 'admin',
      isActive: true,
    });
    console.log(`[seed-admin] Created administrator account for ${email}.`);
  }
}

if (require.main === module) {
  seedAdmin()
    .then(async () => {
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[seed-admin] Error:', err.message);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}

module.exports = { seedAdmin };
