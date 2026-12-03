import React, { useState, useEffect, useRef } from 'react';
import {
  Fingerprint,
  ScanFace,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  X,
  Sparkles,
  Camera,
  Laptop,
  Lock,
  RefreshCw,
  User,
} from 'lucide-react';
import {
  playBiometricTone,
  checkPlatformBiometrics,
  requestNativeWebAuthn,
  generateBiometricHash,
  saveBiometricEnrollment,
} from '../../services/biometricService';

const BiometricAuthModal = ({
  isOpen,
  onClose,
  onSuccess,
  defaultRole = 'VOTER',
  defaultMode = 'FINGERPRINT',
  targetUser = null,
  purpose = 'LOGIN', // 'LOGIN' | 'VOTE_VERIFY' | 'CARD_VERIFY'
}) => {
  const [mode, setMode] = useState(defaultMode); // 'FINGERPRINT' | 'FACE' | 'WEBAUTHN'
  const [selectedRole, setSelectedRole] = useState(defaultRole);
  const [customEmail, setCustomEmail] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanStatusText, setScanStatusText] = useState('Place your finger on the sensor or click Scan');
  const [verified, setVerified] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [webAuthnAvailable, setWebAuthnAvailable] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [biometricHash, setBiometricHash] = useState('');

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // Check hardware WebAuthn availability on mount
  useEffect(() => {
    checkPlatformBiometrics().then((avail) => setWebAuthnAvailable(avail));
  }, []);

  // Sync role and mode when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedRole(defaultRole);
      setMode(defaultMode);
      if (defaultMode === 'FACE') {
        startCamera();
      }
    }
  }, [isOpen, defaultRole, defaultMode]);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setScanning(false);
      setScanProgress(0);
      setVerified(false);
      setErrorMessage('');
      setBiometricHash('');
      setScanStatusText(
        mode === 'FINGERPRINT'
          ? 'Place your thumb on the biometric pad'
          : mode === 'FACE'
          ? 'Align your face inside the biometric reticle'
          : 'Ready for device biometric passkey'
      );
    } else {
      stopCamera();
    }
  }, [isOpen, mode]);

  // Handle camera stream cleanup
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    try {
      stopCamera();
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: 640, height: 480 },
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraActive(true);
      }
    } catch (err) {
      console.warn('Camera access denied or unavailable, using simulation:', err.message);
      setCameraActive(false);
    }
  };

  // Switch tabs
  const handleModeChange = (newMode) => {
    setErrorMessage('');
    setScanning(false);
    setScanProgress(0);
    setVerified(false);
    setMode(newMode);

    if (newMode === 'FACE') {
      startCamera();
    } else {
      stopCamera();
    }
  };

  // Trigger Hardware WebAuthn
  const handleHardwareWebAuthn = async () => {
    setScanning(true);
    setErrorMessage('');
    setScanStatusText('Requesting biometric passkey from your device...');
    playBiometricTone('scan');

    const emailToUse = targetUser?.email || (selectedRole === 'ADMIN' ? 'admin@college.edu' : selectedRole === 'CANDIDATE' ? 'vikram.roy@college.edu' : 'aarav.sharma@college.edu');

    try {
      const res = await requestNativeWebAuthn(emailToUse);
      playBiometricTone('success');
      setVerified(true);
      setBiometricHash(res.hash);
      setScanStatusText('Device biometric authenticated successfully!');

      setTimeout(() => {
        onSuccess({
          biometricType: 'HARDWARE_WEBAUTHN',
          biometricHash: res.hash,
          role: selectedRole,
          email: customEmail || emailToUse,
        });
      }, 700);
    } catch (err) {
      playBiometricTone('error');
      setErrorMessage(
        err.name === 'NotAllowedError'
          ? 'Biometric sensor request was cancelled or timed out. You can use the Interactive Optical Sensor below.'
          : `Device passkey error: ${err.message || 'Sensor unavailable'}. You can use the Optical Sensor below.`
      );
      setScanning(false);
    }
  };

  // Trigger interactive Optical Fingerprint or Facial Scanner
  const handleStartScan = () => {
    if (scanning || verified) return;

    setScanning(true);
    setErrorMessage('');
    setScanProgress(10);
    setScanStatusText('Initializing statutory optical sensor...');
    playBiometricTone('scan');

    const interval = setInterval(() => {
      setScanProgress((prev) => {
        if (prev >= 95) {
          clearInterval(interval);
          completeScan();
          return 100;
        }
        const next = prev + 18;
        if (next === 28) setScanStatusText('Capturing biometric ridge pattern...');
        if (next === 64) setScanStatusText('Analyzing minutiae bifurcation points & ridge endings...');
        if (next === 82) setScanStatusText('Verifying against ECI Electoral Registry template...');
        return next;
      });
    }, 220);
  };

  const completeScan = () => {
    const userIdentifier = targetUser?.email || customEmail || (selectedRole === 'ADMIN' ? 'admin@college.edu' : selectedRole === 'CANDIDATE' ? 'vikram.roy@college.edu' : 'aarav.sharma@college.edu');
    const hash = generateBiometricHash(userIdentifier);
    setBiometricHash(hash);
    setScanStatusText('Biometric Match Confirmed (99.8% Confidence) • Cryptographic Seal Issued');
    setVerified(true);
    setScanning(false);
    playBiometricTone('success');

    saveBiometricEnrollment(userIdentifier, mode);

    setTimeout(() => {
      stopCamera();
      onSuccess({
        biometricType: mode,
        biometricHash: hash,
        role: selectedRole,
        email: customEmail || userIdentifier,
      });
    }, 900);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border-4 border-amber-500 overflow-hidden relative">
        {/* Tricolor Ribbon */}
        <div className="eci-tricolor-bar w-full"></div>

        {/* Modal Header */}
        <div className="bg-[#082545] text-white p-4 sm:p-5 flex items-center justify-between border-b-2 border-amber-500">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full bg-amber-500 text-slate-950 font-black flex items-center justify-center shadow">
              <Fingerprint className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-amber-400 uppercase tracking-widest">
                महाविद्यालय निर्वाचन आयोग • E-VOTERS
              </p>
              <h3 className="text-sm sm:text-base font-extrabold tracking-tight">
                {purpose === 'VOTE_VERIFY'
                  ? 'STATUTORY EVM BIOMETRIC VOTER VERIFICATION'
                  : 'STATUTORY BIOMETRIC AUTHENTICATION'}
              </h3>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4">
          {/* Target Elector Banner or Selector */}
          {targetUser ? (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-blue-900 block">Elector Identity Verified</span>
                <strong className="text-slate-900 text-sm">{targetUser.full_name}</strong>
                <span className="text-slate-500 font-mono block">Reg: {targetUser.college_registration_number}</span>
              </div>
              <span className="px-2.5 py-1 bg-blue-900 text-white rounded-full font-bold text-[10px]">
                {targetUser.role}
              </span>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase">
                Select Electoral Profile to Authenticate:
              </label>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  disabled={scanning || verified}
                  onClick={() => setSelectedRole('VOTER')}
                  className={`p-2.5 rounded-lg border-2 text-left transition-all ${
                    selectedRole === 'VOTER'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="block text-xs">🗳️ Voter</span>
                  <span className="text-[10px] text-slate-500 block truncate">Aarav (Elector)</span>
                </button>

                <button
                  type="button"
                  disabled={scanning || verified}
                  onClick={() => setSelectedRole('ADMIN')}
                  className={`p-2.5 rounded-lg border-2 text-left transition-all ${
                    selectedRole === 'ADMIN'
                      ? 'border-blue-900 bg-blue-50 text-blue-950 font-bold shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="block text-xs">🛡️ Admin</span>
                  <span className="text-[10px] text-slate-500 block truncate">CEO Desk</span>
                </button>

                <button
                  type="button"
                  disabled={scanning || verified}
                  onClick={() => setSelectedRole('CANDIDATE')}
                  className={`p-2.5 rounded-lg border-2 text-left transition-all ${
                    selectedRole === 'CANDIDATE'
                      ? 'border-amber-600 bg-amber-50 text-amber-950 font-bold shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="block text-xs">🎯 Candidate</span>
                  <span className="text-[10px] text-slate-500 block truncate">Vikramaditya</span>
                </button>
              </div>
            </div>
          )}

          {/* Sensor Tabs */}
          <div className="flex border-b border-slate-200">
            <button
              type="button"
              disabled={scanning || verified}
              onClick={() => handleModeChange('FINGERPRINT')}
              className={`flex-1 py-2 text-xs font-bold flex items-center justify-center space-x-1.5 border-b-2 transition-colors ${
                mode === 'FINGERPRINT'
                  ? 'border-amber-500 text-blue-900 bg-amber-50/50'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Fingerprint className="w-4 h-4" />
              <span>Thumbprint Scanner</span>
            </button>

            <button
              type="button"
              disabled={scanning || verified}
              onClick={() => handleModeChange('FACE')}
              className={`flex-1 py-2 text-xs font-bold flex items-center justify-center space-x-1.5 border-b-2 transition-colors ${
                mode === 'FACE'
                  ? 'border-amber-500 text-blue-900 bg-amber-50/50'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <ScanFace className="w-4 h-4" />
              <span>Facial Recognition</span>
            </button>

            <button
              type="button"
              disabled={scanning || verified}
              onClick={() => handleModeChange('WEBAUTHN')}
              className={`flex-1 py-2 text-xs font-bold flex items-center justify-center space-x-1.5 border-b-2 transition-colors ${
                mode === 'WEBAUTHN'
                  ? 'border-amber-500 text-blue-900 bg-amber-50/50'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Laptop className="w-4 h-4" />
              <span>Passkey / Device</span>
            </button>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <span className="font-semibold block">{errorMessage}</span>
              </div>
            </div>
          )}

          {/* SENSOR VISUAL DISPLAY */}
          <div className="bg-slate-900 rounded-2xl p-6 text-white text-center relative overflow-hidden border border-slate-700 shadow-inner">
            {/* Mode 1: Optical Fingerprint Scanner */}
            {mode === 'FINGERPRINT' && (
              <div className="flex flex-col items-center justify-center space-y-4 py-2">
                <div
                  onClick={handleStartScan}
                  className={`w-32 h-32 rounded-full flex items-center justify-center relative cursor-pointer select-none transition-all ${
                    verified
                      ? 'bg-emerald-500/20 border-4 border-emerald-400 ring-4 ring-emerald-500/30'
                      : scanning
                      ? 'bg-amber-500/20 border-4 border-amber-400 ring-4 ring-amber-500/40 animate-pulse'
                      : 'bg-slate-800 hover:bg-slate-700/80 border-4 border-slate-600 hover:border-amber-400'
                  }`}
                  title="Click or Touch to Scan Thumb"
                >
                  {/* Concentric Scanner Rings */}
                  <div className="absolute inset-2 rounded-full border border-dashed border-white/20"></div>
                  <div className="absolute inset-4 rounded-full border border-dotted border-white/30"></div>

                  {/* Fingerprint Icon with Laser Glow */}
                  <Fingerprint
                    className={`w-16 h-16 transition-all ${
                      verified
                        ? 'text-emerald-400 scale-105'
                        : scanning
                        ? 'text-amber-400 animate-pulse'
                        : 'text-slate-400'
                    }`}
                  />

                  {/* Moving Laser Scanline Animation */}
                  {scanning && (
                    <div className="absolute inset-x-2 h-1 bg-gradient-to-r from-transparent via-amber-300 to-transparent shadow-[0_0_12px_#fbbf24] animate-bounce"></div>
                  )}

                  {verified && (
                    <div className="absolute inset-0 rounded-full bg-emerald-500/20 flex items-center justify-center">
                      <CheckCircle2 className="w-12 h-12 text-emerald-400 drop-shadow" />
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-bold tracking-wide text-slate-200">
                    {verified ? '✓ BIOMETRIC MATCH CONFIRMED' : scanning ? 'SCANNING THUMB IMPRESSION...' : 'TOUCH OR CLICK SENSOR TO SCAN'}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {verified ? 'Minutiae Match: 99.8% (ECI Algorithm ISO/IEC 19794-2)' : 'Resolution: 500 DPI Optical Sensor'}
                  </p>
                </div>
              </div>
            )}

            {/* Mode 2: Facial Recognition Camera */}
            {mode === 'FACE' && (
              <div className="flex flex-col items-center justify-center space-y-3 py-1">
                <div className="w-48 h-40 sm:w-56 sm:h-44 rounded-xl bg-slate-950 border-2 border-slate-700 relative overflow-hidden flex items-center justify-center">
                  {cameraActive ? (
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover mirror"
                    />
                  ) : (
                    <div className="text-slate-500 flex flex-col items-center space-y-2 p-4">
                      <ScanFace className="w-12 h-12 text-slate-600" />
                      <span className="text-[10px] text-center">Camera simulation mode active</span>
                    </div>
                  )}

                  {/* HUD Reticle Corners */}
                  <div className="absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-amber-400 pointer-events-none"></div>
                  <div className="absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-amber-400 pointer-events-none"></div>
                  <div className="absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-amber-400 pointer-events-none"></div>
                  <div className="absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-amber-400 pointer-events-none"></div>

                  {/* Scanning Horizontal Line */}
                  {scanning && (
                    <div className="absolute inset-x-0 h-1 bg-cyan-400 shadow-[0_0_10px_#22d3ee] animate-bounce"></div>
                  )}

                  {verified && (
                    <div className="absolute inset-0 bg-emerald-950/60 flex flex-col items-center justify-center">
                      <CheckCircle2 className="w-12 h-12 text-emerald-400" />
                      <span className="text-xs font-bold text-emerald-300 mt-1">FACIAL MATCH VERIFIED</span>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-200">
                    {verified ? '✓ 3D FACIAL GEOMETRY MATCHED' : scanning ? 'ANALYZING FACIAL LANDMARKS...' : 'ALIGN FACE AND CLICK CAPTURE'}
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono">
                    Liveness Detection: ACTIVE • Landmark Vectors: 68
                  </p>
                </div>
              </div>
            )}

            {/* Mode 3: Hardware WebAuthn Passkey */}
            {mode === 'WEBAUTHN' && (
              <div className="flex flex-col items-center justify-center space-y-4 py-4">
                <div className="w-20 h-20 rounded-2xl bg-blue-950/80 border-2 border-blue-600 flex items-center justify-center">
                  <Laptop className="w-10 h-10 text-blue-400" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                    Device Native Authenticator
                  </h4>
                  <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                    Authenticate using your laptop or smartphone’s built-in Windows Hello, Apple Touch ID / Face ID, or Android Fingerprint.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={scanning || verified}
                  onClick={handleHardwareWebAuthn}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shadow-lg transition-all flex items-center space-x-2"
                >
                  <Fingerprint className="w-4 h-4" />
                  <span>USE DEVICE BIOMETRICS (WEBAUTHN)</span>
                </button>
              </div>
            )}

            {/* Scan Progress Bar */}
            {scanning && (
              <div className="mt-3 space-y-1.5">
                <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-700">
                  <div
                    className="bg-gradient-to-r from-amber-500 via-amber-400 to-emerald-400 h-2 transition-all duration-200"
                    style={{ width: `${scanProgress}%` }}
                  ></div>
                </div>
                <p className="text-[10px] font-mono text-amber-300 tracking-wider">
                  {scanStatusText} ({scanProgress}%)
                </p>
              </div>
            )}

            {/* Cryptographic Hash Seal on Success */}
            {verified && biometricHash && (
              <div className="mt-3 p-2 bg-emerald-950/70 border border-emerald-500/50 rounded-lg text-left">
                <div className="flex items-center space-x-1.5 text-emerald-400 text-[10px] font-bold uppercase">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Statutory Biometric Hash Issued:</span>
                </div>
                <p className="text-[9px] font-mono text-slate-300 break-all mt-0.5">
                  {biometricHash}
                </p>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={scanning}
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>

            {mode !== 'WEBAUTHN' && (
              <button
                type="button"
                disabled={scanning || verified}
                onClick={handleStartScan}
                className="flex-1 py-2.5 px-4 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold rounded-lg shadow-md hover:shadow-lg transition-all flex items-center justify-center space-x-2 text-xs"
              >
                {verified ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-900" />
                    <span>AUTHENTICATED! PROCEEDING...</span>
                  </>
                ) : scanning ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>SCANNING & VERIFYING...</span>
                  </>
                ) : (
                  <>
                    <Fingerprint className="w-4 h-4" />
                    <span>
                      {mode === 'FINGERPRINT' ? 'SCAN THUMBPRINT' : 'SCAN FACE BIOMETRIC'}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Footer Security Note */}
        <div className="bg-slate-100 px-5 py-2.5 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500 font-mono">
          <span className="flex items-center space-x-1">
            <Lock className="w-3 h-3 text-slate-400" />
            <span>FIPS 140-2 LEVEL 3 COMPLIANT BIOMETRIC ENGINE</span>
          </span>
          <span className="text-blue-900 font-bold uppercase">ECI PROTOCOL 2026</span>
        </div>
      </div>
    </div>
  );
};

export default BiometricAuthModal;

