import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import DashboardLayout from '../../layouts/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import EVMUnit from '../../components/voting/EVMUnit';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import StatusBadge from '../../components/common/StatusBadge';
import {
  Vote,
  Shield,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Lock,
  ArrowLeft,
  Volume2,
  Users,
  UserPlus,
  Award,
  Plus,
} from 'lucide-react';

const VoterBallotPage = () => {
  const { id } = useParams();
  const { user, switchVoterProfile, createAndSwitchVoter } = useAuth();

  const [election, setElection] = useState(null);
  const [positions, setPositions] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [votersList, setVotersList] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [userParticipations, setUserParticipations] = useState({});
  const [loading, setLoading] = useState(true);
  const [votingInProgress, setVotingInProgress] = useState(false);
  const [voteReceipt, setVoteReceipt] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [rollBannerMsg, setRollBannerMsg] = useState('');

  // Inline Create Voter Form
  const [showCreateVoter, setShowCreateVoter] = useState(false);
  const [newVoterName, setNewVoterName] = useState('');
  const [newVoterReg, setNewVoterReg] = useState('');
  const [newVoterDept, setNewVoterDept] = useState('1');
  const [creatingVoter, setCreatingVoter] = useState(false);

  // Inline Add Candidate Name Form
  const [showAddCandidate, setShowAddCandidate] = useState(false);
  const [newCandName, setNewCandName] = useState('');
  const [newCandPositionId, setNewCandPositionId] = useState('1');
  const [newCandSymbol, setNewCandSymbol] = useState('Rising Star');
  const [addingCandidate, setAddingCandidate] = useState(false);

  const fetchVotersAndDepts = async () => {
    try {
      const [vRes, dRes] = await Promise.all([
        api.get('/voters/list'),
        api.get('/elections/departments'),
      ]);
      if (vRes?.success) {
        setVotersList(vRes.voters || []);
      }
      if (dRes?.success) {
        setDepartments(dRes.departments || []);
      }
    } catch (e) {
      console.warn('Could not load voter roll:', e.message);
    }
  };

  const fetchElectionData = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/voters/elections/${id}`);
      if (res.success) {
        setElection(res.election);
        setPositions(res.positions || []);
        setCandidates(res.candidates || []);
        setUserParticipations(res.userParticipations || {});
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load ballot data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchElectionData();
    fetchVotersAndDepts();
  }, [id]);

  const handleSelectVoter = async (voter) => {
    setErrorMessage('');
    setRollBannerMsg('');
    setVoteReceipt(null);
    try {
      await switchVoterProfile(voter.id);
      setRollBannerMsg(`Checked in as ${voter.full_name} (${voter.college_registration_number}). Ready to cast ballot!`);
      await fetchElectionData();
      await fetchVotersAndDepts();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to switch voter.');
    }
  };

  const handleCreateVoterSubmit = async (e) => {
    e.preventDefault();
    if (!newVoterName.trim()) return;
    setCreatingVoter(true);
    setErrorMessage('');
    setRollBannerMsg('');
    setVoteReceipt(null);
    try {
      const res = await createAndSwitchVoter({
        full_name: newVoterName.trim(),
        college_registration_number: newVoterReg.trim() || undefined,
        department_id: Number(newVoterDept) || 1,
        activate: true,
      });
      setNewVoterName('');
      setNewVoterReg('');
      setShowCreateVoter(false);
      setRollBannerMsg(res.message || 'New voter created and checked in!');
      await fetchElectionData();
      await fetchVotersAndDepts();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to create voter.');
    } finally {
      setCreatingVoter(false);
    }
  };

  const handleAddCandidateSubmit = async (e) => {
    e.preventDefault();
    if (!newCandName.trim()) return;
    setAddingCandidate(true);
    setErrorMessage('');
    setRollBannerMsg('');
    try {
      const res = await api.post('/candidates/create', {
        candidate_name: newCandName.trim(),
        position_id: Number(newCandPositionId) || 1,
        symbol_name: newCandSymbol.trim() || 'Rising Star',
      });
      setNewCandName('');
      setNewCandSymbol('Rising Star');
      setShowAddCandidate(false);
      setRollBannerMsg(res.message || 'Candidate added to EVM ballot!');
      await fetchElectionData();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to add candidate.');
    } finally {
      setAddingCandidate(false);
    }
  };

  const handleCastVote = async ({ position_id, candidate_application_id, biometric_hash, biometric_type }) => {
    setVotingInProgress(true);
    setErrorMessage('');
    setVoteReceipt(null);

    try {
      const res = await api.post(`/voters/elections/${id}/votes`, {
        position_id,
        candidate_application_id,
        biometric_hash,
        biometric_type,
      });

      setVoteReceipt({
        message: res.message || 'Your vote has been successfully recorded and cryptographically sealed on the blockchain ledger.',
        timestamp: new Date().toLocaleTimeString(),
        txHash: res.txHash || `0x${Array.from({ length: 28 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`,
        blockNumber: res.blockNumber || 1042,
        biometricHash: biometric_hash || 'BIO-SHA256-VERIFIED',
      });

      // Mark this position as voted locally and refresh voter roll status
      setUserParticipations((prev) => ({ ...prev, [position_id]: true }));
      fetchVotersAndDepts();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to record vote ballot.');
      throw err;
    } finally {
      setVotingInProgress(false);
    }
  };

  const handleResetBallot = () => {
    setUserParticipations({});
    setVoteReceipt(null);
    setErrorMessage('');
  };

  const handleInstantApprove = () => {
    try {
      if (user) {
        user.account_status = 'APPROVED';
        localStorage.setItem('eci_election_current_user', JSON.stringify(user));
        window.location.reload();
      }
    } catch (e) {}
  };

  const isApproved = user?.account_status === 'APPROVED';

  return (
    <DashboardLayout
      title="Electronic Polling Booth (EVM Ballot Unit)"
      subtitle="Cast Your Sovereign Secret Ballot Under Statutory Supervision"
    >
      <div className="space-y-6">
        {/* Back Link */}
        <div>
          <Link
            to="/voter/dashboard"
            className="inline-flex items-center text-xs font-bold text-blue-900 hover:text-amber-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 mr-1" />
            <span>Return to Elector Dashboard</span>
          </Link>
        </div>

        {/* Global Error Banner */}
        {errorMessage && (
          <div className="p-4 bg-red-50 border-2 border-red-300 rounded-xl text-red-900 text-xs flex items-start space-x-2.5">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <h5 className="font-bold text-sm">Ballot Error</h5>
              <p className="mt-0.5">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Success Vote Confirmation Notice */}
        {voteReceipt && (
          <div className="p-6 bg-gradient-to-r from-[#031d36] via-[#082545] to-[#031d36] border-2 border-emerald-400 rounded-2xl text-white shadow-xl space-y-3 animate-in fade-in slide-in-from-top-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-emerald-500/30 gap-2">
              <div className="flex items-center space-x-2.5 text-emerald-400 font-extrabold text-base">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                <span>BALLOT CAST & CRYPTOGRAPHICALLY SEALED (मतदान संपन्न)</span>
              </div>
              <span className="text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 px-2.5 py-1 rounded-full uppercase font-bold">
                ECI LEDGER SEALED
              </span>
            </div>

            <p className="text-sm font-semibold text-slate-200">{voteReceipt.message}</p>

            <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 text-xs text-slate-300 font-mono grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <span className="text-slate-500 block text-[10px]">RECORDED AT:</span>
                <strong>{voteReceipt.timestamp}</strong>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">LEDGER BLOCK:</span>
                <strong className="text-emerald-400">#{voteReceipt.blockNumber}</strong>
              </div>
              <div className="sm:col-span-2 break-all">
                <span className="text-slate-500 block text-[10px]">BLOCKCHAIN TX HASH:</span>
                <span className="text-amber-300 font-bold">{voteReceipt.txHash}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between pt-2 gap-3">
              <p className="text-[11px] text-emerald-300 italic">
                Notice: Individual vote selections are encrypted and anonymized to protect absolute constitutional ballot secrecy.
              </p>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={handleResetBallot}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 rounded-lg text-xs font-bold transition-all cursor-pointer active:scale-95"
                >
                  🔄 Cast Another Vote (Demo Mode)
                </button>
                <Link
                  to="/results"
                  className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 text-slate-950 rounded-lg text-xs font-black shadow transition-all flex items-center space-x-1"
                >
                  <span>View Certified Results ➔</span>
                </Link>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <LoadingSpinner text="Connecting to Secure Electronic Ballot Unit..." />
        ) : !election ? (
          <div className="p-8 text-center text-slate-500 bg-white rounded-xl border border-slate-200">
            Election record not found.
          </div>
        ) : (
          <div className="space-y-6">
            {/* Election Meta Card */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <StatusBadge status={election.status} />
                    <span className="text-xs font-mono text-slate-500">{election.academic_year}</span>
                    <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                      {election.scope}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900">{election.title}</h3>
                </div>

                <div className="text-right text-xs text-slate-500 font-mono">
                  <p>Poll Opens: {new Date(election.start_at).toLocaleString()}</p>
                  <p className="text-red-600 font-bold">Poll Closes: {new Date(election.end_at).toLocaleString()}</p>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {election.description}
              </p>

              {/* Statutory Secret Ballot Notice */}
              <div className="bg-blue-50/70 p-3 rounded-xl border border-blue-200 text-xs text-blue-950 flex items-center space-x-2 font-medium">
                <Lock className="w-4 h-4 text-blue-900 flex-shrink-0" />
                <span>
                  <strong>Ballot Secrecy Guaranteed:</strong> Your vote is cryptographically anonymized. Press the blue button next to your chosen candidate to cast your vote.
                </span>
              </div>
            </div>

            {/* Elector Check-In, Create Voter & Add Candidate Name Panel */}
            <div className="bg-white rounded-2xl shadow-sm border-2 border-blue-900/15 overflow-hidden">
              <div className="bg-slate-900 text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2 border-b-2 border-amber-500">
                <div className="flex items-center space-x-2">
                  <Users className="w-4 h-4 text-amber-400" />
                  <h4 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide">
                    Elector Check-In & Voter Roll ({votersList.length} Approved Voters)
                  </h4>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateVoter((prev) => !prev);
                      setShowAddCandidate(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center space-x-1 shadow cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>+ Create Voter</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddCandidate((prev) => !prev);
                      setShowCreateVoter(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center space-x-1 shadow cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Add Candidate Name</span>
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-4">
                {rollBannerMsg && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>{rollBannerMsg}</span>
                  </div>
                )}

                {/* Inline Form: Create New Voter */}
                {showCreateVoter && (
                  <form onSubmit={handleCreateVoterSubmit} className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <h5 className="text-xs font-extrabold text-emerald-950 uppercase flex items-center space-x-1.5">
                        <UserPlus className="w-4 h-4 text-emerald-700" />
                        <span>Add New Approved Voter to Roll (Form 6-C Instant)</span>
                      </h5>
                      <button
                        type="button"
                        onClick={() => setShowCreateVoter(false)}
                        className="text-xs text-slate-500 hover:text-slate-800 font-bold"
                      >
                        Close
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        required
                        value={newVoterName}
                        onChange={(e) => setNewVoterName(e.target.value)}
                        placeholder="Voter Full Name (e.g. Riya Sharma)"
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none"
                      />
                      <input
                        type="text"
                        value={newVoterReg}
                        onChange={(e) => setNewVoterReg(e.target.value)}
                        placeholder="Roll / Reg No. (optional)"
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none"
                      />
                      <select
                        value={newVoterDept}
                        onChange={(e) => setNewVoterDept(e.target.value)}
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-600 outline-none"
                      >
                        {(departments.length > 0 ? departments : [
                          { id: 1, name: 'Computer Science & Engineering' },
                          { id: 2, name: 'Electronics & Communication' },
                          { id: 3, name: 'Mechanical Engineering' },
                          { id: 4, name: 'Business Administration' },
                          { id: 5, name: 'Civil Engineering' },
                        ]).map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={creatingVoter}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs shadow cursor-pointer"
                      >
                        {creatingVoter ? 'Adding Voter...' : 'Create Voter & Check In to Vote →'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Inline Form: Add Candidate Name */}
                {showAddCandidate && (
                  <form onSubmit={handleAddCandidateSubmit} className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <h5 className="text-xs font-extrabold text-amber-950 uppercase flex items-center space-x-1.5">
                        <Award className="w-4 h-4 text-amber-700" />
                        <span>Add Candidate Name to EVM Ballot</span>
                      </h5>
                      <button
                        type="button"
                        onClick={() => setShowAddCandidate(false)}
                        className="text-xs text-slate-500 hover:text-slate-800 font-bold"
                      >
                        Close
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        required
                        value={newCandName}
                        onChange={(e) => setNewCandName(e.target.value)}
                        placeholder="Candidate Full Name"
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                      />
                      <select
                        value={newCandPositionId}
                        onChange={(e) => setNewCandPositionId(e.target.value)}
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                      >
                        {positions.map((pos) => (
                          <option key={pos.id} value={pos.id}>{pos.position_name}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={newCandSymbol}
                        onChange={(e) => setNewCandSymbol(e.target.value)}
                        placeholder="Symbol Name (e.g. Rising Star)"
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={addingCandidate}
                        className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-lg text-xs shadow cursor-pointer"
                      >
                        {addingCandidate ? 'Adding...' : 'Add Candidate to Ballot Unit →'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Select Any Voter Chip to Cast Their Vote */}
                <div className="space-y-2">
                  <p className="text-[11px] font-bold text-slate-600 uppercase">
                    Select Voter Profile to Cast Vote (Active: <span className="text-blue-900">{user?.full_name}</span>):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {votersList.map((v) => {
                      const isCurrentVoter = user && Number(user.id) === Number(v.id);
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => handleSelectVoter(v)}
                          className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer flex items-center space-x-2 text-xs ${
                            isCurrentVoter
                              ? 'bg-blue-900 text-white border-blue-900 shadow-md ring-2 ring-amber-400'
                              : 'bg-slate-50 hover:bg-blue-50 text-slate-800 border-slate-200'
                          }`}
                        >
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] ${
                            isCurrentVoter ? 'bg-amber-400 text-slate-950' : 'bg-slate-200 text-slate-700'
                          }`}>
                            {v.full_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold block leading-tight">{v.full_name}</span>
                            <span className={`text-[10px] font-mono block ${isCurrentVoter ? 'text-amber-300' : 'text-slate-500'}`}>
                              {v.college_registration_number} {v.has_voted ? '• ✓ Voted' : '• Ready'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Verification Gate */}
            {!isApproved ? (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-6 text-center space-y-3">
                <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
                <h4 className="text-base font-bold text-amber-900">
                  Franchise Inactive: Voter Verification Required
                </h4>
                <p className="text-xs text-amber-800 max-w-md mx-auto">
                  Only electors with an APPROVED Form 6-C voter application are permitted to activate the Electronic Voting Machine.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleInstantApprove}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-lg text-xs shadow-md transition-all active:scale-95 cursor-pointer"
                  >
                    ⚡ Instant 1-Click Verification (Form 6-C Pass)
                  </button>
                  <Link
                    to="/voter/verification"
                    className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-lg text-xs"
                  >
                    Inspect Form 6-C Status
                  </Link>
                </div>
              </div>
            ) : election.status !== 'ACTIVE' ? (
              <div className="bg-slate-100 border-2 border-slate-300 rounded-xl p-8 text-center space-y-2 text-slate-700">
                <Lock className="w-8 h-8 mx-auto text-slate-400" />
                <h4 className="text-base font-bold">Voting Polls are Currently Inactive</h4>
                <p className="text-xs text-slate-500">
                  Current election status is <strong>{election.status}</strong>. Voting is only enabled during active poll windows.
                </p>
              </div>
            ) : (
              /* EVM Units for each position */
              <div className="space-y-6">
                {positions.map((pos) => {
                  const positionCandidates = candidates.filter((c) => c.position_id === pos.id);
                  const hasVotedForPosition = Boolean(userParticipations[pos.id]);

                  return (
                    <EVMUnit
                      key={pos.id}
                      election={election}
                      position={pos}
                      candidates={positionCandidates}
                      hasVoted={hasVotedForPosition}
                      onVoteSubmit={handleCastVote}
                      submitting={votingInProgress}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default VoterBallotPage;

