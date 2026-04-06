// src/components/BiometricStatus.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const BiometricStatus = ({ email }) => {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchBiometricStatus = async () => {
      if (!email) return;

      try {
        const response = await fetch(`http://localhost:5000/api/biometric/status/${email}`, {
          credentials: 'include'
        });

        if (response.ok) {
          const data = await response.json();
          setStatus(data.data);
        } else {
          setStatus({ error: 'Failed to fetch biometric status' });
        }
      } catch (error) {
        console.error('Error fetching biometric status:', error);
        setStatus({ error: 'Network error' });
      } finally {
        setLoading(false);
      }
    };

    fetchBiometricStatus();
  }, [email]);

  const getStatusColor = (isVerified) => {
    return isVerified 
      ? { bg: 'bg-emerald-50', border: 'border-emerald-500', text: 'text-emerald-700', icon: 'text-emerald-500' }
      : { bg: 'bg-rose-50', border: 'border-rose-500', text: 'text-rose-700', icon: 'text-rose-500' };
  };

  const StatusIcon = ({ verified }) => (
    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${verified ? 'bg-emerald-100' : 'bg-rose-100'}`}>
      <svg className={`w-6 h-6 ${verified ? 'text-emerald-600' : 'text-rose-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        {verified ? (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
        ) : (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
        )}
      </svg>
    </div>
  );

  if (loading) {
    return (
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8">
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
            <div className="absolute inset-2 border-4 border-teal-200 border-b-teal-500 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
          </div>
          <p className="text-slate-600 font-medium animate-pulse">Loading biometric status...</p>
        </div>
      </div>
    );
  }

  if (status?.error) {
    return (
      <div className="bg-gradient-to-r from-rose-50 to-red-50 border-l-4 border-rose-500 rounded-2xl p-6 shadow-lg">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-rose-100 rounded-full flex items-center justify-center flex-shrink-0">
            <svg className="w-6 h-6 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-bold text-rose-900 mb-1">Status Check Failed</h3>
            <p className="text-rose-700">{status.error}</p>
          </div>
        </div>
      </div>
    );
  }

  const emailStatus = getStatusColor(status.emailVerified);
  const bioStatus = getStatusColor(status.biometricRegistered);
  const blockchainStatus = getStatusColor(status.blockchainVerified);

  const overallComplete = status.emailVerified && status.biometricRegistered && status.blockchainVerified;

  return (
    <div className="space-y-6">
      {/* Overall Status Banner */}
      <div className={`rounded-2xl p-6 shadow-lg border-2 ${overallComplete ? 'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-200' : 'bg-gradient-to-r from-amber-50 to-orange-50 border-amber-200'}`}>
        <div className="flex items-center gap-4">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center ${overallComplete ? 'bg-emerald-100' : 'bg-amber-100'}`}>
            <svg className={`w-8 h-8 ${overallComplete ? 'text-emerald-600' : 'text-amber-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {overallComplete ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              )}
            </svg>
          </div>
          <div>
            <h3 className={`text-xl font-bold ${overallComplete ? 'text-emerald-900' : 'text-amber-900'}`}>
              {overallComplete ? 'All Systems Secure' : 'Setup Incomplete'}
            </h3>
            <p className={`${overallComplete ? 'text-emerald-700' : 'text-amber-700'}`}>
              {overallComplete 
                ? 'Your account is fully secured with biometric authentication' 
                : 'Complete the steps below to secure your account'}
            </p>
          </div>
        </div>
      </div>

      {/* Status Cards Grid */}
      <div className="grid md:grid-cols-3 gap-4">
        {/* Email Verification */}
        <div className={`rounded-xl p-5 border-2 transition-all duration-300 ${emailStatus.bg} ${emailStatus.border}`}>
          <div className="flex items-start gap-3">
            <StatusIcon verified={status.emailVerified} />
            <div className="flex-1">
              <h4 className={`font-bold ${emailStatus.text} mb-1`}>Email Verification</h4>
              <p className="text-sm text-slate-600">
                {status.emailVerified ? 'Verified & Active' : 'Pending Verification'}
              </p>
            </div>
          </div>
        </div>

        {/* Biometric Registration */}
        <div className={`rounded-xl p-5 border-2 transition-all duration-300 ${bioStatus.bg} ${bioStatus.border}`}>
          <div className="flex items-start gap-3">
            <StatusIcon verified={status.biometricRegistered} />
            <div className="flex-1">
              <h4 className={`font-bold ${bioStatus.text} mb-1`}>Biometric Registration</h4>
              <p className="text-sm text-slate-600">
                {status.biometricRegistered ? 'Face & Hand Registered' : 'Not Registered'}
              </p>
            </div>
          </div>
        </div>

        {/* Blockchain Verification */}
        <div className={`rounded-xl p-5 border-2 transition-all duration-300 ${blockchainStatus.bg} ${blockchainStatus.border}`}>
          <div className="flex items-start gap-3">
            <StatusIcon verified={status.blockchainVerified} />
            <div className="flex-1">
              <h4 className={`font-bold ${blockchainStatus.text} mb-1`}>Blockchain</h4>
              <p className="text-sm text-slate-600">
                {status.blockchainVerified ? 'Identity Anchored' : 'Not Anchored'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Biometric Types Detail */}
      <div className="bg-white rounded-2xl shadow-md border border-slate-200 p-6">
        <h4 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
          <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          Registered Biometric Types
        </h4>
        
        <div className="flex flex-wrap gap-3">
          {status.hasFaceData ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-50 to-purple-50 text-indigo-700 rounded-full border border-indigo-200 font-medium">
              <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center">
                <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              Face Recognition
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-500 rounded-full border border-slate-200">
              <div className="w-8 h-8 bg-slate-200 rounded-full flex items-center justify-center">
                <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                </svg>
              </div>
              Face: Not Registered
            </div>
          )}

          {status.hasFingerprintData ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-teal-50 to-cyan-50 text-teal-700 rounded-full border border-teal-200 font-medium">
              <div className="w-8 h-8 bg-teal-100 rounded-full flex items-center justify-center">
                <svg className="w-4 h-4 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 11.5V14m0-2.5v-6a1.5 1.5 0 113 0m-3 6a1.5 1.5 0 00-3 0v2a7.5 7.5 0 0015 0v-5a1.5 1.5 0 00-3 0m-6-3V11m0-5.5v-1a1.5 1.5 0 013 0v1m0 0V11m0-5.5a1.5 1.5 0 013 0v3m0 0V11" />
                </svg>
              </div>
              Palm Geometry
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-500 rounded-full border border-slate-200">
              <div className="w-8 h-8 bg-slate-200 rounded-full flex items-center justify-center">
                <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                </svg>
              </div>
              Hand: Not Registered
            </div>
          )}
        </div>
      </div>

      {/* Blockchain Transaction */}
      {status.blockchainTransaction && (
        <div className="bg-slate-900 rounded-2xl p-6 text-white">
          <h4 className="text-lg font-bold mb-3 flex items-center gap-2">
            <svg className="w-5 h-5 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            Blockchain Transaction
          </h4>
          <div className="bg-slate-800 rounded-lg p-4 font-mono text-xs text-slate-300 break-all border border-slate-700">
            {status.blockchainTransaction}
          </div>
          <p className="mt-2 text-sm text-slate-400">
            Your identity is permanently anchored to the blockchain
          </p>
        </div>
      )}

      {/* Action Button */}
      {!status.biometricRegistered && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-200 rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center flex-shrink-0">
              <svg className="w-8 h-8 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="text-center sm:text-left flex-1">
              <h4 className="text-lg font-bold text-amber-900 mb-1">Complete Your Setup</h4>
              <p className="text-amber-800 text-sm">
                Register your biometrics to enable secure voting and protect your account
              </p>
            </div>
            <button
              onClick={() => navigate(`/face-capture?email=${encodeURIComponent(email)}`)}
              className="flex-shrink-0 inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-xl hover:from-indigo-700 hover:to-purple-700 transform hover:scale-105 transition-all duration-300 shadow-lg shadow-indigo-500/30"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Register Now
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default BiometricStatus;