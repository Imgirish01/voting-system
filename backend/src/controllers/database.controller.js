const db = require('../config/database');

/**
 * Get Database Telemetry & Full Table Snapshot
 */
const getDatabaseExplorer = async (req, res, next) => {
  try {
    const [status, snapshot] = await Promise.all([
      db.getDatabaseStatus(),
      db.getDatabaseSnapshot(),
    ]);

    return res.json({
      success: true,
      status,
      tableNames: snapshot.tableNames,
      tables: snapshot.tables,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Lightweight Database Status
 */
const getStatus = async (req, res, next) => {
  try {
    const status = await db.getDatabaseStatus();
    return res.json({
      success: true,
      database: status,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Insert Record Directly Into Database Table
 */
const insertRecord = async (req, res, next) => {
  try {
    const { table, data } = req.body;
    if (!table || !data) {
      return res.status(400).json({
        success: false,
        message: 'Table name and record data are required.',
      });
    }

    const record = await db.insertDatabaseRecord(table, data);
    return res.status(201).json({
      success: true,
      message: `Record inserted into table "${table}" successfully.`,
      record,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to insert database record.',
    });
  }
};

/**
 * Delete Record by Table & ID
 */
const deleteRecord = async (req, res, next) => {
  try {
    const { table, id } = req.params;
    const result = await db.deleteDatabaseRecord(table, id);
    return res.json({
      success: true,
      message: `Record #${id} deleted from table "${table}".`,
      result,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to delete database record.',
    });
  }
};

/**
 * Export Full Database Snapshot
 */
const exportDatabase = async (req, res, next) => {
  try {
    const snapshot = await db.getDatabaseSnapshot();
    return res.json({
      success: true,
      exportedAt: new Date().toISOString(),
      ...snapshot,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Reset JSON Store Database to Default Seed Data
 */
const resetDatabase = async (req, res, next) => {
  try {
    const result = await db.resetDatabaseStore();
    return res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to reset database.',
    });
  }
};

module.exports = {
  getDatabaseExplorer,
  getStatus,
  insertRecord,
  deleteRecord,
  exportDatabase,
  resetDatabase,
};
