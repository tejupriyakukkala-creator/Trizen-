const mongoose = require('mongoose');

async function connectDB(uri) {
  const mongoUri = uri || process.env.MONGO_URI;

  if (!mongoUri || mongoUri.includes('<db_username>') || mongoUri.includes('<db_password>')) {
    throw new Error(
      'MONGO_URI is missing or still contains placeholder credentials. Update backend/.env with valid MongoDB connection credentials.'
    );
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log(`[db] Connected to MongoDB (${mongoose.connection.name})`);
  return mongoose.connection;
}

module.exports = { connectDB };
