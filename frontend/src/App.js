// src/App.jsx
import React, { useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import * as faceapi from "face-api.js";

// ─── Static imports (must stay at top) ───
import Dashboard from './components/Dashboard';
import FaceCapture from './components/FaceCapture';
import ConfirmEmail from './components/ConfirmEmail';
import LoginPage from './components/LoginPage';
import { SignupPage } from './components/SignupPage';
import { VerificationPage } from './components/VerificationPage';
import FaceDetection from './components/FaceDetection';
import ElectionDashboard from "./components/ElectionDashboard";
import FaqPage from "./components/FaqPage";
import AboutUs from "./components/AboutUs";
import EmailSentPage from "./components/EmailSentPage";
import FingerprintCapture from './components/FingerprintCapture';
import LiveResult from './components/Dashboard';

// ─── Admin static imports ───
import AdminLogin from './components/Admin/AdminLogin';
import AdminDashboard from './components/Admin/AdminDashboard';
import DepartmentsPage from './components/Admin/DepartmentsPage';
import ClassesPage from './components/Admin/ClassesPage';
import StudentsPage from './components/Admin/StudentsPage';
import ContestantsPage from './components/Admin/ContestantsPage';
import ResultsPage from './components/Admin/ResultsPage';
import AdminRequestsPage from './components/Admin/AdminRequestsPage';
import ElectionsPage from './components/Admin/ElectionsPage';

// ─── Dynamic lazy imports ───
const StudentRequestForm = lazy(() => import('./components/StudentRequestForm'));
const VotePageWith3FA = lazy(() => import('./components/VotePageWith3FA'));

// Loading Component
const PageLoader = () => (
  <div className="min-h-screen bg-slate-50 flex items-center justify-center">
    <div className="flex flex-col items-center gap-4">
      <div className="relative w-16 h-16">
        <div className="absolute inset-0 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
        <div className="absolute inset-2 border-4 border-teal-200 border-b-teal-500 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
      </div>
      <p className="text-slate-600 font-medium animate-pulse">Loading SecureVote...</p>
    </div>
  </div>
);

// 404 Component
const NotFoundPage = () => (
  <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
    <div className="text-center max-w-md w-full">
      <div className="w-24 h-24 bg-gradient-to-br from-indigo-100 to-purple-100 rounded-full flex items-center justify-center mx-auto mb-6">
        <svg className="w-12 h-12 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <h1 className="text-6xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-4">404</h1>
      <p className="text-xl text-slate-600 mb-8">Page Not Found</p>
      <button
        onClick={() => window.location.href = '/'}
        className="inline-flex items-center gap-2 px-8 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-xl hover:from-indigo-700 hover:to-purple-700 transform hover:scale-105 transition-all duration-300 shadow-xl shadow-indigo-500/30"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
        Return Home
      </button>
    </div>
  </div>
);

function App() {
  // Load face-api models globally once
  useEffect(() => {
    const MODEL_URL = process.env.PUBLIC_URL + "/models";
    Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]).catch(err => console.error('Global model load error:', err));
  }, []);

  return (
    <Router>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* ─── Student / Public routes ─── */}
          <Route path="/" element={<Dashboard />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/confirm-email" element={<ConfirmEmail />} />
          <Route path="/email-sent" element={<EmailSentPage />} />
          <Route path="/dashboard" element={<ElectionDashboard />} />
          <Route path="/live-results" element={<LiveResult />} />
          <Route path="/faqs" element={<FaqPage />} />
          <Route path="/about" element={<AboutUs />} />
          <Route path="/face" element={<FaceDetection />} />
          <Route path="/verify" element={<VerificationPage />} />
          <Route path="/face-capture" element={<FaceCapture />} />
          <Route path="/fingerprint-capture" element={<FingerprintCapture />} />

          {/* New student approval request page */}
          <Route path="/request-approval" element={<StudentRequestForm />} />

          {/* New secure voting page with 3FA */}
          <Route path="/vote" element={<VotePageWith3FA />} />

          {/* ─── Admin routes ─── */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/departments" element={<DepartmentsPage />} />
          <Route path="/admin/classes" element={<ClassesPage />} />
          <Route path="/admin/students" element={<StudentsPage />} />
          <Route path="/admin/contestants" element={<ContestantsPage />} />
          <Route path="/admin/results" element={<ResultsPage />} />
          <Route path="/admin/requests" element={<AdminRequestsPage />} />
          <Route path="/admin/elections" element={<ElectionsPage />} />

          {/* 404 fallback */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;