// src/components/Admin/AdminRequestsPage.jsx
import React, { useState, useEffect } from 'react';
import SidebarAdmin from './SidebarAdmin';
import adminApi from '../../services/adminApi';   // ← Centralized admin API

export default function AdminRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [processingId, setProcessingId] = useState(null);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      setError('');

      // Assuming backend route is under admin prefix
      const res = await adminApi.get('/student-requests/pending');

      setRequests(res.data.data || []);
    } catch (err) {
      console.error('Failed to load requests:', err);
      setError(
        err.response?.data?.message ||
        'Failed to load pending student requests. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (id, action) => {
    if (!window.confirm(`Are you sure you want to ${action} this request?`)) return;

    setProcessingId(id);
    try {
      // Assuming backend routes: /admin/student-requests/:id/approve  or  /reject
      await adminApi.post(`/student-requests/${id}/${action}`);

      setRequests((prev) => prev.filter((req) => req._id !== id));

      setToast({
        show: true,
        message: `Request ${action === 'approve' ? 'approved' : 'rejected'} successfully`,
        type: 'success'
      });

      // Auto-hide toast after 3 seconds
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        `Failed to ${action} request. Please try again.`;

      setToast({ show: true, message: msg, type: 'error' });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-100">
      <SidebarAdmin />

      <div className="flex-1 p-6 sm:p-8 lg:p-10 overflow-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">
          Pending Student Approval Requests
        </h1>

        {/* Toast notification */}
        {toast.show && (
          <div
            className={`fixed top-6 right-6 z-50 px-6 py-4 rounded-lg shadow-xl text-white flex items-center gap-3 transition-all duration-300 transform ${
              toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
            }`}
          >
            {toast.type === 'success' ? '✅' : '❌'} {toast.message}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="animate-spin rounded-full h-14 w-14 border-t-4 border-blue-600 border-solid"></div>
            <p className="mt-6 text-lg text-gray-600 font-medium">
              Loading pending requests...
            </p>
          </div>
        ) : error ? (
          <div className="bg-red-50 border-l-4 border-red-500 p-6 rounded-lg max-w-3xl mx-auto">
            <p className="text-red-700 font-medium">{error}</p>
          </div>
        ) : requests.length === 0 ? (
          <div className="bg-white rounded-xl shadow-lg p-12 text-center max-w-4xl mx-auto">
            <h3 className="text-2xl font-semibold text-gray-700 mb-3">
              No pending requests
            </h3>
            <p className="text-gray-500">
              All student requests have been processed.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {requests.map((req) => (
              <div
                key={req._id}
                className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-200 hover:shadow-xl transition-all duration-200"
              >
                <div className="p-6">
                  <h3 className="text-xl font-semibold text-gray-900 mb-3 truncate">
                    {req.fullName}
                  </h3>
                  <div className="space-y-2.5 text-gray-700 text-sm">
                    <p>
                      <span className="font-medium">Roll No:</span> {req.rollNumber}
                    </p>
                    <p>
                      <span className="font-medium">Department:</span> {req.department}
                    </p>
                    <p>
                      <span className="font-medium">Class/Batch:</span> {req.classBatch}
                    </p>
                    <p className="text-xs text-gray-500 mt-4">
                      Requested on: {new Date(req.createdAt).toLocaleString('en-PK', {
                        dateStyle: 'medium',
                        timeStyle: 'short'
                      })}
                    </p>
                  </div>
                </div>

                <div className="px-6 py-4 bg-gray-50 flex gap-4 justify-end border-t">
                  <button
                    onClick={() => handleAction(req._id, 'reject')}
                    disabled={processingId === req._id}
                    className={`px-6 py-2.5 rounded-lg font-medium text-white transition-all ${
                      processingId === req._id
                        ? 'bg-red-400 cursor-not-allowed'
                        : 'bg-red-600 hover:bg-red-700 active:bg-red-800'
                    }`}
                  >
                    Reject
                  </button>
                  <button
                    onClick={() => handleAction(req._id, 'approve')}
                    disabled={processingId === req._id}
                    className={`px-6 py-2.5 rounded-lg font-medium text-white transition-all ${
                      processingId === req._id
                        ? 'bg-green-400 cursor-not-allowed'
                        : 'bg-green-600 hover:bg-green-700 active:bg-green-800'
                    }`}
                  >
                    {processingId === req._id ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        </svg>
                        Processing...
                      </span>
                    ) : (
                      'Approve'
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}