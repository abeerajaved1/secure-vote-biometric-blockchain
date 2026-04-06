// Frontend/src/components/ConfirmEmail.jsx
import React, { useEffect, useState } from 'react';

export default function ConfirmEmail() {
  const [status, setStatus] = useState('verifying'); // verifying, success, error
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token');

    if (!token) {
      setStatus('error');
      setMessage('Invalid or missing verification link');
      setTimeout(() => {
        window.location.href = '/';
      }, 3000);
      return;
    }

    // Step 1: Try to confirm the token
    fetch(`http://localhost:5000/api/auth/confirm-email?token=${token}`, {
      credentials: 'include',
    })
      .then(res => res.json())
      .then(() => {
        getCurrentUserAndRedirect();
      })
      .catch(() => {
        getCurrentUserAndRedirect();
      });
  }, []);

  const getCurrentUserAndRedirect = () => {
    fetch('http://localhost:5000/api/auth/me', {
      credentials: 'include',
    })
      .then(res => res.json())
      .then(data => {
        const email = data.user?.email || data.email || '';
        
        if (email && email.includes('@')) {
          setStatus('success');
          setMessage('Email confirmed successfully!');
          setTimeout(() => {
            window.location.href = `/face-capture?email=${encodeURIComponent(email)}`;
          }, 1500);
        } else {
          setStatus('error');
          setMessage('Could not detect your email. Redirecting to login...');
          setTimeout(() => {
            window.location.href = '/';
          }, 3000);
        }
      })
      .catch(() => {
        setStatus('error');
        setMessage('Session expired. Redirecting to login...');
        setTimeout(() => {
          window.location.href = '/';
        }, 3000);
      });
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'success':
        return (
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6 animate-bounce">
            <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
            </svg>
          </div>
        );
      case 'error':
        return (
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mb-6 animate-shake">
            <svg className="w-10 h-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
        );
      default:
        return (
          <div className="relative w-24 h-24 mb-6">
            <div className="absolute inset-0 border-4 border-indigo-100 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin"></div>
            <div className="absolute inset-2 border-4 border-teal-400 rounded-full border-b-transparent animate-spin-reverse"></div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background Decorations */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob"></div>
        <div className="absolute top-1/3 right-1/4 w-96 h-96 bg-teal-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-2000"></div>
        <div className="absolute -bottom-8 left-1/3 w-96 h-96 bg-purple-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob animation-delay-4000"></div>
      </div>

      {/* Main Card */}
      <div className="relative bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl p-8 sm:p-12 max-w-md w-full border border-white/50 text-center">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-br from-indigo-600 to-teal-500 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>

        {/* Status Icon */}
        <div className="flex justify-center">
          {getStatusIcon()}
        </div>

        {/* Text Content */}
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-3">
          {status === 'verifying' ? 'Verifying Email' : status === 'success' ? 'All Set!' : 'Oops!'}
        </h1>
        
        <p className="text-slate-600 text-lg mb-8 leading-relaxed">
          {message}
        </p>

        {/* Progress Bar for Verifying State */}
        {status === 'verifying' && (
          <div className="w-full bg-slate-200 rounded-full h-2 mb-6 overflow-hidden">
            <div className="bg-gradient-to-r from-indigo-600 to-teal-500 h-2 rounded-full animate-progress"></div>
          </div>
        )}

        {/* Status Indicators */}
        <div className="flex items-center justify-center gap-2 text-sm text-slate-500">
          {status === 'verifying' ? (
            <>
              <span className="w-2 h-2 bg-indigo-600 rounded-full animate-pulse"></span>
              Securing your session...
            </>
          ) : status === 'success' ? (
            <>
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              Redirecting to biometric setup...
            </>
          ) : (
            <>
              <span className="w-2 h-2 bg-red-500 rounded-full"></span>
              Redirecting to home...
            </>
          )}
        </div>

        {/* Help Text */}
        <div className="mt-8 pt-6 border-t border-slate-200">
          <p className="text-xs text-slate-400">
            SecureVote Verification System • v2.0
          </p>
        </div>
      </div>

      {/* Custom Styles */}
      <style jsx>{`
        @keyframes spin-reverse {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
        .animate-spin-reverse {
          animation: spin-reverse 1.5s linear infinite;
        }
        @keyframes blob {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(30px, -50px) scale(1.1); }
          66% { transform: translate(-20px, 20px) scale(0.9); }
        }
        .animate-blob {
          animation: blob 7s infinite;
        }
        .animation-delay-2000 {
          animation-delay: 2s;
        }
        .animation-delay-4000 {
          animation-delay: 4s;
        }
        @keyframes progress {
          0% { width: 0%; }
          50% { width: 70%; }
          100% { width: 100%; }
        }
        .animate-progress {
          animation: progress 2s ease-in-out infinite;
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
          20%, 40%, 60%, 80% { transform: translateX(5px); }
        }
        .animate-shake {
          animation: shake 0.5s ease-in-out;
        }
      `}</style>
    </div>
  );
}