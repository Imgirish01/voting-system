try {
  require('dotenv').config();
} catch (e) {}

const app = require('../backend/src/app');
const db = require('../backend/src/config/database');

module.exports = async (req, res) => {
  try {
    await db.ensureInitialized();
  } catch (err) {
    console.error('Database serverless boot warning:', err.message);
  }
  return app(req, res);
};
