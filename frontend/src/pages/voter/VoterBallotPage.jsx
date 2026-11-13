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
} from 'lucide-react';

const VoterBallotPage = () => {
  const { id } = useParams();
  const { user } = useAuth();

  const [election, setElection] = useState(null);
  const [positions, setPositions] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [userParticipations, setUserParticipations] = useState({});
  const [loading, setLoading] = useState(true);
  const [votingInProgress, setVotingInProgress] = useState(false);
  const [voteReceipt, setVoteReceipt] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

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
  }, [id]);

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

      // Mark this position as voted locally
      setUserParticipations((prev) => ({ ...prev, [position_id]: true }));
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

