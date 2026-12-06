const Notification = require('../models/Notification');
const User = require('../models/User');

async function createNotification({ userId, title, message, type = 'info', metadata = {} }, session = null) {
  const options = session ? { session } : {};
  const [doc] = await Notification.create(
    [
      {
        userId,
        title,
        message,
        type,
        metadata,
      },
    ],
    options
  );
  return doc;
}

async function notifyAdmins({ title, message, type = 'application_update', metadata = {} }, session = null) {
  const admins = await User.find({ role: 'admin', isActive: true }).select('_id').session(session || null);
  if (!admins.length) return [];

  const docs = admins.map((admin) => ({
    userId: admin._id,
    title,
    message,
    type,
    metadata,
  }));

  const options = session ? { session } : {};
  return Notification.insertMany(docs, options);
}

module.exports = {
  createNotification,
  notifyAdmins,
};
