// src/components/Admin/ContestantsPage.jsx
import React, { useState, useEffect } from 'react';
import SidebarAdmin from './SidebarAdmin';
import { useNavigate } from 'react-router-dom';
import adminApi from '../../services/adminApi';

const ContestantsPage = () => {
  const [contestants, setContestants] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [elections, setElections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [showModal, setShowModal] = useState(false);
  const [editingContestant, setEditingContestant] = useState(null);
  const [selectedElection, setSelectedElection] = useState('');

  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: '',
    position: 'President',
    department: '',
    manifesto: '',
    photoUrl: '',
  });

  const positions = [
    'President',
    'Vice President',
    'General Secretary',
    'Treasurer',
    'Event Coordinator',
    'Other',
  ];

  // Fetch elections & departments once on mount
  useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true);
      setError('');

      try {
        const [electionsRes, deptsRes] = await Promise.all([
          adminApi.get('/elections'),
          adminApi.get('/departments'),
        ]);

        if (electionsRes.data.success) {
          const electionsData = electionsRes.data.data || [];
          setElections(electionsData);

          // Auto-select first active or first available election
          if (electionsData.length > 0 && !selectedElection) {
            const active = electionsData.find((e) => e.isActive || e.status === 'active');
            setSelectedElection(active ? active._id : electionsData[0]._id);
          }
        } else {
          setError('Failed to load elections');
        }

        if (deptsRes.data.success) {
          setDepartments(deptsRes.data.data || []);
        } else {
          setError('Failed to load departments');
        }
      } catch (err) {
        console.error('Initial data fetch error:', err);
        if (err.response?.status === 401) {
          setError('Session expired. Redirecting to login...');
          setTimeout(() => navigate('/admin/login'), 1800);
        } else {
          setError(err.response?.data?.message || 'Failed to load required data');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchInitialData();
  }, [navigate]);

  // Fetch contestants when selected election changes
  useEffect(() => {
    if (!selectedElection) {
      setContestants([]);
      return;
    }

    const fetchContestants = async () => {
      try {
        const res = await adminApi.get(`/contestants?electionId=${selectedElection}`);
        if (res.data.success) {
          setContestants(res.data.data || []);
        }
      } catch (err) {
        console.error('Contestants fetch error:', err);
        if (err.response?.status === 401) {
          navigate('/admin/login');
        }
      }
    };

    fetchContestants();
  }, [selectedElection, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    setSaving(true);
    setError('');

    try {
      const data = { ...formData, election: selectedElection };

      if (editingContestant) {
        await adminApi.put(`/contestants/${editingContestant._id}`, data);
      } else {
        await adminApi.post('/contestants', data);
      }

      setShowModal(false);
      setEditingContestant(null);
      resetForm();

      // Refresh list
      const res = await adminApi.get(`/contestants?electionId=${selectedElection}`);
      if (res.data.success) setContestants(res.data.data || []);

      setToast({
        show: true,
        message: editingContestant ? 'Contestant updated!' : 'Contestant added successfully!',
        type: 'success',
      });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save contestant';
      setError(msg);
      setToast({ show: true, message: msg, type: 'error' });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setFormData({
      fullName: '',
      position: 'President',
      department: '',
      manifesto: '',
      photoUrl: '',
    });
  };

  const handleEdit = (contestant) => {
    setEditingContestant(contestant);
    setFormData({
      fullName: contestant.fullName,
      position: contestant.position,
      department: contestant.department?._id || '',
      manifesto: contestant.manifesto || '',
      photoUrl: contestant.photoUrl || '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this contestant?')) return;

    try {
      await adminApi.delete(`/contestants/${id}`);

      // Refresh list
      const res = await adminApi.get(`/contestants?electionId=${selectedElection}`);
      if (res.data.success) setContestants(res.data.data || []);

      setToast({
        show: true,
        message: 'Contestant deleted successfully',
        type: 'success',
      });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete contestant';
      setToast({ show: true, message: msg, type: 'error' });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-100">
      <SidebarAdmin />

      <div className="flex-1 p-6 md:p-8 lg:p-10 overflow-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
          <div>
            <h2 className="text-3xl font-bold text-gray-900">Contestants Management</h2>
            <p className="text-gray-600 mt-1">Add, edit or remove candidates for elections</p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full sm:w-auto">
            <select
              className="border border-gray-300 rounded-lg px-4 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60 w-full sm:w-64"
              value={selectedElection}
              onChange={(e) => setSelectedElection(e.target.value)}
              disabled={loading || elections.length === 0}
            >
              <option value="">
                {elections.length === 0 ? 'No elections available' : 'Select Election'}
              </option>
              {elections.map((election) => (
                <option key={election._id} value={election._id}>
                  {election.title} ({election.status || 'unknown'})
                </option>
              ))}
            </select>

            <button
              onClick={() => {
                setEditingContestant(null);
                resetForm();
                setShowModal(true);
              }}
              disabled={loading || !selectedElection}
              className="bg-blue-600 text-white px-5 py-2.5 rounded-lg hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto shadow-sm"
            >
              + Add Contestant
            </button>
          </div>
        </div>

        {/* Toast */}
        {toast.show && (
          <div
            className={`fixed top-6 right-6 z-50 px-6 py-4 rounded-lg shadow-xl text-white flex items-center gap-3 transition-all duration-300 transform ${
              toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
            }`}
          >
            {toast.type === 'success' ? '✅' : '❌'} {toast.message}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-5 rounded-lg mb-6">
            {error}
          </div>
        )}

        {/* Loading */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="animate-spin rounded-full h-14 w-14 border-t-4 border-blue-600 border-solid"></div>
            <p className="mt-6 text-lg text-gray-600 font-medium">
              Loading elections, departments & contestants...
            </p>
          </div>
        ) : !selectedElection ? (
          <div className="bg-white rounded-xl shadow-lg p-12 text-center max-w-4xl mx-auto">
            <h3 className="text-2xl font-semibold text-gray-700 mb-4">
              No Election Selected
            </h3>
            <p className="text-gray-600 text-lg mb-6">
              {elections.length === 0
                ? 'No elections found. Create one first in the Elections section.'
                : 'Select an election from the dropdown to manage its contestants.'}
            </p>
            {elections.length === 0 && (
              <button
                onClick={() => navigate('/admin/elections')}
                className="bg-blue-600 text-white px-8 py-3 rounded-lg hover:bg-blue-700 transition"
              >
                Go to Elections
              </button>
            )}
          </div>
        ) : contestants.length === 0 ? (
          <div className="bg-yellow-50 border-l-4 border-yellow-500 p-10 rounded-lg text-center max-w-4xl mx-auto">
            <h3 className="text-xl font-semibold text-yellow-800 mb-4">
              No Contestants in this Election
            </h3>
            <p className="text-yellow-700 mb-6">
              Add your first candidate using the button above.
            </p>
            <button
              onClick={() => {
                setEditingContestant(null);
                resetForm();
                setShowModal(true);
              }}
              className="bg-yellow-600 text-white px-8 py-3 rounded-lg hover:bg-yellow-700 transition"
            >
              + Add First Contestant
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-lg overflow-hidden border border-gray-200">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Photo
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Name
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Position
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Department
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Votes
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {contestants.map((c) => (
                    <tr key={c._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        {c.photoUrl ? (
                          <img
                            src={c.photoUrl}
                            alt={c.fullName}
                            className="h-12 w-12 rounded-full object-cover ring-2 ring-gray-200"
                            onError={(e) => {
                              e.target.src = 'https://via.placeholder.com/48?text=?';
                            }}
                          />
                        ) : (
                          <div className="h-12 w-12 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 font-bold">
                            {c.fullName?.charAt(0) || '?'}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 font-medium text-gray-900">{c.fullName}</td>
                      <td className="px-6 py-4">
                        <span className="px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                          {c.position}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-700">
                        {c.department?.name || 'N/A'}
                      </td>
                      <td className="px-6 py-4 font-semibold text-gray-900">
                        {c.voteCount || 0}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => handleEdit(c)}
                          className="text-indigo-600 hover:text-indigo-900 mr-4"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(c._id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Modal - Add/Edit Contestant */}
        {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
              <div className="p-6 md:p-8">
                <h3 className="text-2xl font-bold text-gray-900 mb-6">
                  {editingContestant ? 'Edit Contestant' : 'Add New Contestant'}
                </h3>

                {error && (
                  <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4 mb-6 rounded-r">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Department <span className="text-red-500">*</span>
                    </label>
                    <select
                      required
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      disabled={departments.length === 0 || saving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                    >
                      <option value="">Select Department</option>
                      {departments.map((dept) => (
                        <option key={dept._id} value={dept._id}>
                          {dept.name} ({dept.code || '-'})
                        </option>
                      ))}
                    </select>
                    {departments.length === 0 && (
                      <p className="mt-2 text-sm text-red-600">
                        No departments available. Add departments first.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Full Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      disabled={saving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                      placeholder="Enter full name"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Position <span className="text-red-500">*</span>
                    </label>
                    <select
                      required
                      value={formData.position}
                      onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                      disabled={saving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                    >
                      {positions.map((pos) => (
                        <option key={pos} value={pos}>
                          {pos}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Photo URL (optional)
                    </label>
                    <input
                      type="url"
                      value={formData.photoUrl}
                      onChange={(e) => setFormData({ ...formData, photoUrl: e.target.value })}
                      disabled={saving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                      placeholder="https://example.com/photo.jpg"
                    />
                    {formData.photoUrl && (
                      <div className="mt-2">
                        <img
                          src={formData.photoUrl}
                          alt="Preview"
                          className="h-20 w-20 rounded-md object-cover border border-gray-200"
                          onError={(e) => (e.target.style.display = 'none')}
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Manifesto (optional)
                    </label>
                    <textarea
                      rows="4"
                      value={formData.manifesto}
                      onChange={(e) => setFormData({ ...formData, manifesto: e.target.value })}
                      disabled={saving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                      placeholder="Candidate's vision, promises, and agenda..."
                    />
                  </div>

                  <div className="flex justify-end gap-4 pt-6 border-t">
                    <button
                      type="button"
                      onClick={() => setShowModal(false)}
                      disabled={saving}
                      className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving || !formData.department || !formData.fullName}
                      className={`px-6 py-3 text-white font-medium rounded-lg transition flex items-center gap-2 ${
                        saving
                          ? 'bg-blue-400 cursor-not-allowed'
                          : 'bg-blue-600 hover:bg-blue-700'
                      }`}
                    >
                      {saving && (
                        <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        </svg>
                      )}
                      {editingContestant ? 'Update Contestant' : 'Add Contestant'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ContestantsPage;