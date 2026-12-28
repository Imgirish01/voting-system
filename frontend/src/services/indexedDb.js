// Browser IndexedDB Persistence Engine for E-Voters Relational Database
const DB_NAME = 'evoters_database';
const DB_VERSION = 1;
const STORE_NAME = 'tables';

let dbInstance = null;

export const openIndexedDb = () => {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    if (dbInstance) {
      resolve(dbInstance);
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'tableName' });
      }
    };
    request.onsuccess = () => {
      dbInstance = request.result;
      resolve(dbInstance);
    };
    request.onerror = () => reject(request.error);
  });
};

export const syncStoreToIndexedDb = async (storeObj) => {
  try {
    const db = await openIndexedDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const os = tx.objectStore(STORE_NAME);
    const keys = [
      'departments',
      'users',
      'voter_applications',
      'elections',
      'election_positions',
      'candidate_applications',
      'voter_participations',
      'votes',
      'notifications',
      'audit_logs',
    ];
    for (const k of keys) {
      os.put({
        tableName: k,
        rows: Array.isArray(storeObj[k]) ? storeObj[k] : [],
        updatedAt: new Date().toISOString(),
      });
    }
  } catch (e) {
    // Non-fatal in private browsing or restricted environments
  }
};

export const hydrateStoreFromIndexedDb = async () => {
  try {
    const db = await openIndexedDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const os = tx.objectStore(STORE_NAME);
      const req = os.getAll();
      req.onsuccess = () => {
        const result = {};
        (req.result || []).forEach((item) => {
          result[item.tableName] = item.rows || [];
        });
        resolve(Object.keys(result).length > 0 ? result : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch (e) {
    return null;
  }
};
