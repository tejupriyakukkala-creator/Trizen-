const mongoose = require('mongoose');
const Category = require('../models/Category');
const asyncHandler = require('../utils/asyncHandler');

const getHealth = asyncHandler(async (req, res) => {
  const readyState = mongoose.connection.readyState;
  const dbStatus = readyState === 1 ? 'connected' : 'disconnected';

  res.status(readyState === 1 ? 200 : 503).json({
    success: readyState === 1,
    status: readyState === 1 ? 'ok' : 'degraded',
    service: 'ServiceHub API',
    database: dbStatus,
    timestamp: new Date().toISOString(),
  });
});

const getCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 });
  res.status(200).json({
    success: true,
    data: { categories },
  });
});

module.exports = {
  getHealth,
  getCategories,
};
