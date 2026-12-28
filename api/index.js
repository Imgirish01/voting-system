try {
  require('dotenv').config();
} catch (e) {}

const app = require('../backend/src/app');
const db = require('../backend/src/config/database');

module.exports = async (req, res) => {
  try {
    // Reconstruct original /api/... path when invoked via Vercel rewrite
    if (req.url && req.url.includes('__path=')) {
      const parsed = new URL(req.url, 'http://localhost');
      const targetPath = (parsed.searchParams.get('__path') || '').replace(/^\/+/, '');
      parsed.searchParams.delete('__path');
      const qs = parsed.searchParams.toString();
      req.url = `/api/${targetPath}${qs ? `?${qs}` : ''}`;
    }

    await db.ensureInitialized();
  } catch (err) {
    console.error('Database serverless boot warning:', err.message);
  }
  return app(req, res);
};
