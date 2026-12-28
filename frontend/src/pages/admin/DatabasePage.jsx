import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout';
import api, { probeServerDatabase } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import {
  Database,
  Server,
  Table,
  Plus,
  Trash2,
  Download,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Code,
  HardDrive,
} from 'lucide-react';

const DatabasePage = () => {
  const [status, setStatus] = useState(null);
  const [serverHealth, setServerHealth] = useState(null);
  const [tableNames, setTableNames] = useState([]);
  const [tables, setTables] = useState({});
  const [selectedTable, setSelectedTable] = useState('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Insert Record Form State
  const [showInsertForm, setShowInsertForm] = useState(false);
  const [insertTargetTable, setInsertTargetTable] = useState('users');
  const [newUserFullName, setNewUserFullName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState('VOTER');
  const [newUserReg, setNewUserReg] = useState('');
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptCode, setNewDeptCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showSchema, setShowSchema] = useState(false);

  const fetchDatabaseExplorer = async () => {
    try {
      setLoading(true);
      setError('');
      const [dbRes, healthRes] = await Promise.all([
        api.get('/admin/database'),
        probeServerDatabase(),
      ]);

      if (dbRes?.success) {
        setStatus(dbRes.status);
        setTableNames(dbRes.tableNames || []);
        setTables(dbRes.tables || {});
        if (dbRes.tableNames?.length > 0 && !dbRes.tableNames.includes(selectedTable)) {
          setSelectedTable(dbRes.tableNames[0]);
        }
      }
      if (healthRes?.database) {
        setServerHealth(healthRes.database);
      }
    } catch (err) {
      setError(err.message || 'Failed to load database explorer.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDatabaseExplorer();
  }, []);

  const handleInsertRecord = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setMessage('');

    try {
      const payload =
        insertTargetTable === 'users'
          ? {
              table: 'users',
              data: {
                full_name: newUserFullName,
                email: newUserEmail || undefined,
                role: newUserRole,
                college_registration_number: newUserReg || undefined,
                account_status: 'APPROVED',
              },
            }
          : {
              table: 'departments',
              data: {
                name: newDeptName,
                code: newDeptCode,
              },
            };

      const res = await api.post('/admin/database/records', payload);
      if (res?.success) {
        setMessage(res.message || 'Record inserted successfully.');
        setNewUserFullName('');
        setNewUserEmail('');
        setNewUserReg('');
        setNewDeptName('');
        setNewDeptCode('');
        setShowInsertForm(false);
        setSelectedTable(insertTargetTable);
        await fetchDatabaseExplorer();
      } else {
        setError(res?.message || 'Insert failed.');
      }
    } catch (err) {
      setError(err.message || 'Failed to insert record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRecord = async (table, id) => {
    if (!window.confirm(`Delete record #${id} from "${table}"?`)) return;
    setError('');
    setMessage('');
    try {
      const res = await api.delete(`/admin/database/records/${table}/${id}`);
      if (res?.success) {
        setMessage(res.message || `Record #${id} deleted.`);
        await fetchDatabaseExplorer();
      } else {
        setError(res?.message || 'Failed to delete record.');
      }
    } catch (err) {
      setError(err.message || 'Delete failed.');
    }
  };

  const handleExportJson = async () => {
    try {
      const res = await api.get('/admin/database/export');
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `evoters-database-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage('Database JSON backup downloaded.');
    } catch (err) {
      setError(err.message || 'Export failed.');
    }
  };

  const handleResetDatabase = async () => {
    if (!window.confirm('Reset local database to clean default seeded records?')) return;
    try {
      const res = await api.post('/admin/database/reset');
      if (res?.success) {
        setMessage(res.message || 'Database reset cleanly.');
        await fetchDatabaseExplorer();
      } else {
        setError(res?.message || 'Reset failed.');
      }
    } catch (err) {
      setError(err.message || 'Reset failed.');
    }
  };

  const currentRows = Array.isArray(tables[selectedTable]) ? tables[selectedTable] : [];
  const filteredRows = currentRows.filter((row) => {
    if (!searchQuery.trim()) return true;
    return JSON.stringify(row).toLowerCase().includes(searchQuery.trim().toLowerCase());
  });

  const columns =
    filteredRows.length > 0
      ? Object.keys(filteredRows[0]).filter((col) => col !== 'symbol_svg' && col !== 'password_hash')
      : [];

  return (
    <DashboardLayout
      title="Relational Database Explorer & Engine Console"
      subtitle="Live Schema Inspection, Record Management & Cloud MySQL / IndexedDB Telemetry"
    >
      <div className="space-y-6">
        {/* Status Banner Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-4 border-2 border-emerald-500/40 shadow-sm flex items-start space-x-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center flex-shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase text-slate-400">Active DB Engine</p>
              <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                {status?.engine || 'Relational Engine'}
              </h4>
              <span className="inline-flex items-center space-x-1 text-[10px] font-bold text-emerald-700 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>CONNECTED</span>
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex items-start space-x-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-900 flex items-center justify-center flex-shrink-0">
              <HardDrive className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase text-slate-400">Database Schema</p>
              <h4 className="text-sm font-extrabold text-slate-900 font-mono truncate">
                {status?.database || 'college_voting_db'}
              </h4>
              <p className="text-[10px] text-slate-500 truncate">{status?.host || 'localhost'}</p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex items-start space-x-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center flex-shrink-0">
              <Table className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-slate-400">Total Tables / Rows</p>
              <h4 className="text-sm font-extrabold text-slate-900">
                {status?.tablesCount || tableNames.length} Tables • {status?.totalRecords || 0} Rows
              </h4>
              <p className="text-[10px] text-slate-500">Normalized relational schema</p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex items-start space-x-3">
            <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center flex-shrink-0">
              <Server className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase text-slate-400">Serverless / API Node</p>
              <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                {serverHealth ? `${serverHealth.engine} (${serverHealth.totalRecords} rows)` : 'Client IndexedDB Sync'}
              </h4>
              <p className="text-[10px] text-slate-500 truncate">
                {serverHealth?.engine === 'MySQL' ? 'Cloud MySQL Connected' : 'Zero-Config Persistent DB'}
              </p>
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowInsertForm((prev) => !prev)}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs flex items-center space-x-1.5 shadow cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Insert Record</span>
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white font-bold rounded-lg text-xs flex items-center space-x-1.5 shadow cursor-pointer"
            >
              <Download className="w-4 h-4 text-amber-400" />
              <span>Export JSON Backup</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSchema((prev) => !prev)}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-lg text-xs flex items-center space-x-1.5 cursor-pointer"
            >
              <Code className="w-4 h-4 text-amber-400" />
              <span>{showSchema ? 'Hide SQL / Cloud Setup' : 'SQL Schema & Cloud MySQL Setup'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchDatabaseExplorer}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg text-xs flex items-center space-x-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleResetDatabase}
              className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold rounded-lg text-xs cursor-pointer"
            >
              Reset Seed Data
            </button>
          </div>
        </div>

        {/* Notifications */}
        {message && (
          <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs font-semibold flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{message}</span>
          </div>
        )}
        {error && (
          <div className="p-3 bg-red-50 border border-red-300 text-red-900 rounded-xl text-xs font-semibold flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* SQL Schema & Cloud MySQL Setup Instructions */}
        {showSchema && (
          <div className="bg-slate-900 text-slate-200 rounded-2xl p-5 border-2 border-amber-500/70 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-700 pb-2">
              <div className="flex items-center space-x-2 text-amber-400 font-bold text-xs uppercase">
                <ShieldCheck className="w-4 h-4" />
                <span>MySQL Cloud Connection & Automatic Schema Provisioning</span>
              </div>
              <span className="text-[10px] font-mono text-emerald-400">database/schema.sql Ready</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              The backend automatically detects <code className="text-amber-300">DATABASE_URL</code>,{' '}
              <code className="text-amber-300">MYSQL_URL</code>, or <code className="text-amber-300">DB_HOST / DB_USER / DB_PASSWORD / DB_NAME</code>{' '}
              environment variables (works with Aiven, TiDB Cloud, Railway, PlanetScale, or local MySQL). On first connection, it automatically provisions all 11 relational tables and seeds default records. When no external MySQL server is attached, data is automatically persisted via the Zero-Config Relational Engine &amp; Browser IndexedDB (<code className="text-emerald-300">evoters_database</code>).
            </p>
          </div>
        )}

        {/* Insert Record Form */}
        {showInsertForm && (
          <form onSubmit={handleInsertRecord} className="bg-white rounded-2xl p-5 border-2 border-emerald-400 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-sm font-extrabold text-slate-900 flex items-center space-x-2">
                <Plus className="w-4 h-4 text-emerald-600" />
                <span>Insert New Database Record</span>
              </h4>
              <div className="flex items-center space-x-2 text-xs">
                <span className="text-slate-500 font-semibold">Target Table:</span>
                <select
                  value={insertTargetTable}
                  onChange={(e) => setInsertTargetTable(e.target.value)}
                  className="px-2.5 py-1 bg-slate-100 border border-slate-300 rounded-lg font-bold text-slate-800"
                >
                  <option value="users">users (Voters / Candidates / Admin)</option>
                  <option value="departments">departments</option>
                </select>
              </div>
            </div>

            {insertTargetTable === 'users' ? (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={newUserFullName}
                  onChange={(e) => setNewUserFullName(e.target.value)}
                  placeholder="Full Name (e.g. Kabir Sen)"
                  className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <input
                  type="email"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="Email (optional auto)"
                  className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <input
                  type="text"
                  value={newUserReg}
                  onChange={(e) => setNewUserReg(e.target.value)}
                  placeholder="Roll / Reg No. (optional)"
                  className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value)}
                  className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-600 font-bold"
                >
                  <option value="VOTER">VOTER (Approved)</option>
                  <option value="CANDIDATE">CANDIDATE</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="Department Name (e.g. Artificial Intelligence & Data Science)"
                  className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <input
                  type="text"
                  required
                  value={newDeptCode}
                  onChange={(e) => setNewDeptCode(e.target.value)}
                  placeholder="Department Code (e.g. AIDS)"
                  className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            )}

            <div className="flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setShowInsertForm(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs shadow cursor-pointer"
              >
                {submitting ? 'Saving...' : 'Save Record to Database'}
              </button>
            </div>
          </form>
        )}

        {/* Table Selector Tabs + Data Viewer */}
        {loading ? (
          <LoadingSpinner text="Reading Database Tables & Schema..." />
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Table Pills */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
              <div className="flex flex-wrap gap-2">
                {tableNames.map((tName) => {
                  const active = selectedTable === tName;
                  const count = (tables[tName] || []).length;
                  return (
                    <button
                      key={tName}
                      type="button"
                      onClick={() => {
                        setSelectedTable(tName);
                        setSearchQuery('');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#082545] text-white shadow ring-2 ring-amber-400'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <Table className={`w-3.5 h-3.5 ${active ? 'text-amber-400' : 'text-slate-400'}`} />
                      <span className="font-mono">{tName}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                          active ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Search Bar */}
              <div className="relative max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search rows in "${selectedTable}"...`}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-900 outline-none"
                />
              </div>
            </div>

            {/* Table Content */}
            {filteredRows.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No rows in table <strong className="font-mono">{selectedTable}</strong>
                {searchQuery ? ` matching "${searchQuery}"` : ''}.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[520px]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider">
                    <tr>
                      {columns.map((col) => (
                        <th key={col} className="p-3 whitespace-nowrap font-mono text-[11px]">
                          {col}
                        </th>
                      ))}
                      <th className="p-3 text-right whitespace-nowrap font-mono text-[11px]">ACTION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRows.slice(0, 100).map((row, idx) => (
                      <tr key={row.id || idx} className="hover:bg-slate-50 transition-colors">
                        {columns.map((col) => {
                          const val = row[col];
                          const display =
                            val === null || val === undefined
                              ? '—'
                              : typeof val === 'object'
                              ? JSON.stringify(val)
                              : String(val);
                          return (
                            <td key={col} className="p-3 max-w-[240px] truncate text-slate-700" title={display}>
                              {display}
                            </td>
                          );
                        })}
                        <td className="p-3 text-right whitespace-nowrap">
                          {row.id && !(selectedTable === 'users' && Number(row.id) === 1) ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteRecord(selectedTable, row.id)}
                              className="inline-flex items-center space-x-1 px-2 py-1 rounded bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-mono">PROTECTED</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default DatabasePage;
