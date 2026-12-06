const mongoose = require('mongoose');

/**
 * Executes work inside a MongoDB transaction when supported by the deployment topology
 * (such as MongoDB Atlas replica sets), and falls back cleanly on standalone instances.
 */
async function runInTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    try {
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } catch (err) {
      const msg = err?.message || '';
      const isStandaloneUnsupported =
        err?.code === 20 ||
        msg.includes('Transaction numbers are only allowed on a replica set member') ||
        msg.includes('does not support retryable writes');

      if (isStandaloneUnsupported) {
        return await work(null);
      }
      throw err;
    }
  } finally {
    await session.endSession();
  }
}

module.exports = { runInTransaction };
