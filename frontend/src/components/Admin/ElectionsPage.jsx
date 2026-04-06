// src/components/Admin/ElectionsPage.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SidebarAdmin from './SidebarAdmin';
import adminApi from '../../services/adminApi';

const ElectionsPage = () => {
  const [elections, setElections] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [showModal, setShowModal] = useState(false);
  const [editingElection, setEditingElection] = useState(null);

  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    startDate: '',
    endDate: '',
    departments: [],
    isActive: false,
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError('');

      const [electionsRes, deptsRes] = await Promise.all([
        adminApi.get('/elections'),
        adminApi.get('/departments'),
      ]);

      if (electionsRes.data.success) {
        setElections(electionsRes.data.data || []);
      } else {
        setError(electionsRes.data.message || 'Failed to load elections');
      }

      if (deptsRes.data.success) {
        setDepartments(deptsRes.data.data || []);
      } else {
        setError(deptsRes.data.message || 'Failed to load departments');
      }
    } catch (err) {
      console.error('Failed to fetch elections/departments:', err);
      if (err.response?.status === 401) {
        setError('Session expired. Redirecting to login...');
        setTimeout(() => navigate('/admin/login'), 1800);
      } else {
        setError(err.response?.data?.message || 'Could not load data');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    setSaving(true);
    setError('');

    try {
      const data = {
        ...formData,
        startDate: formData.startDate ? new Date(formData.startDate).toISOString() : undefined,
        endDate: formData.endDate ? new Date(formData.endDate).toISOString() : undefined,
      };

      if (editingElection) {
        await adminApi.put(`/elections/${editingElection._id}`, data);
      } else {
        await adminApi.post('/elections', data);
      }

      setShowModal(false);
      setEditingElection(null);
      resetForm();
      fetchData();

      setToast({
        show: true,
        message: editingElection ? 'Election updated successfully' : 'Election created successfully',
        type: 'success',
      });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save election';
      setError(msg);
      setToast({ show: true, message: msg, type: 'error' });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      startDate: '',
      endDate: '',
      departments: [],
      isActive: false,
    });
  };

  const handleEdit = (election) => {
    setEditingElection(election);
    setFormData({
      title: election.title,
      description: election.description || '',
      startDate: election.startDate ? new Date(election.startDate).toISOString().slice(0, 16) : '',
      endDate: election.endDate ? new Date(election.endDate).toISOString().slice(0, 16) : '',
      departments: election.departments?.map((d) => d._id) || [],
      isActive: election.isActive || false,
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this election? This cannot be undone.')) return;

    try {
      await adminApi.delete(`/elections/${id}`);
      fetchData();

      setToast({
        show: true,
        message: 'Election deleted successfully',
        type: 'success',
      });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete election';
      setToast({ show: true, message: msg, type: 'error' });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
    }
  };

  const handleToggleActive = async (id) => {
    try {
      await adminApi.patch(`/elections/${id}/toggle`);
      fetchData();

      setToast({
        show: true,
        message: 'Election active status updated',
        type: 'success',
      });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to toggle active status';
      setToast({ show: true, message: msg, type: 'error' });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
    }
  };

  const handleDeptSelect = (deptId) => {
    const newDepts = formData.departments.includes(deptId)
      ? formData.departments.filter((id) => id !== deptId)
      : [...formData.departments, deptId];
    setFormData({ ...formData, departments: newDepts });
  };

  const getStatusBadge = (election) => {
    const now = new Date();
    const start = new Date(election.startDate);
    const end = new Date(election.endDate);

    if (election.status === 'cancelled') {
      return <span className="px-3 py-1 bg-red-100 text-red-800 rounded-full text-xs font-medium">Cancelled</span>;
    }
    if (now < start) {
      return <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-medium">Upcoming</span>;
    }
    if (now >= start && now <= end) {
      return <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">Active</span>;
    }
    return <span className="px-3 py-1 bg-gray-100 text-gray-800 rounded-full text-xs font-medium">Completed</span>;
  };

  return (
    <div className="flex min-h-screen bg-gray-100">
      <SidebarAdmin />

      <div className="flex-1 p-6 md:p-8 lg:p-10 overflow-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
          <div>
            <h2 className="text-3xl font-bold text-gray-900">Elections Management</h2>
            <p className="text-gray-600 mt-1">Create, edit, and manage student voting elections</p>
          </div>
          <button
            onClick={() => {
              setEditingElection(null);
              resetForm();
              setShowModal(true);
            }}
            className="bg-blue-600 text-white px-5 py-2.5 rounded-lg hover:bg-blue-700 transition shadow-sm"
          >
            + Create Election
          </button>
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
            <p className="mt-6 text-lg text-gray-600 font-medium">Loading elections and departments...</p>
          </div>
        ) : elections.length === 0 ? (
          <div className="bg-white rounded-xl shadow-lg p-12 text-center max-w-4xl mx-auto">
            <h3 className="text-2xl font-semibold text-gray-700 mb-4">
              No Elections Yet
            </h3>
            <p className="text-gray-600 text-lg mb-6">
              Create your first election using the button above.
            </p>
            <button
              onClick={() => {
                setEditingElection(null);
                resetForm();
                setShowModal(true);
              }}
              className="bg-blue-600 text-white px-8 py-3 rounded-lg hover:bg-blue-700 transition"
            >
              + Create First Election
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-200">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Title
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Start Date
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      End Date
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Active
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {elections.map((election) => (
                    <tr key={election._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{election.title}</div>
                        <div className="text-sm text-gray-500 mt-1">
                          {election.description?.substring(0, 60)}
                          {election.description?.length > 60 ? '...' : ''}
                        </div>
                      </td>
                      <td className="px-6 py-4">{getStatusBadge(election)}</td>
                      <td className="px-6 py-4 text-gray-700">
                        {election.startDate ? new Date(election.startDate).toLocaleDateString('en-PK') : '-'}
                      </td>
                      <td className="px-6 py-4 text-gray-700">
                        {election.endDate ? new Date(election.endDate).toLocaleDateString('en-PK') : '-'}
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => handleToggleActive(election._id)}
                          disabled={saving}
                          className={`px-4 py-1.5 rounded-lg text-sm font-medium transition ${
                            election.isActive
                              ? 'bg-green-600 text-white hover:bg-green-700'
                              : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
                          } disabled:opacity-50`}
                        >
                          {election.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => handleEdit(election)}
                          className="text-indigo-600 hover:text-indigo-800 mr-4"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(election._id)}
                          className="text-red-600 hover:text-red-800"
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

        {/* Modal - Create/Edit Election */}
        {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="p-6 md:p-8">
                <h3 className="text-2xl font-bold text-gray-900 mb-6">
                  {editingElection ? 'Edit Election' : 'Create New Election'}
                </h3>

                {error && (
                  <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4 mb-6 rounded-r">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Election Title <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      disabled={saving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                      placeholder="e.g., Student Council Election 2025-2026"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Description (optional)
                    </label>
                    <textarea
                      rows="3"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      disabled={saving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                      placeholder="Purpose, rules, or any important notes about this election..."
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Start Date & Time <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={formData.startDate}
                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                        disabled={saving}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        End Date & Time <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={formData.endDate}
                        onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                        disabled={saving}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Participating Departments (select multiple)
                    </label>
                    <div className="border border-gray-300 rounded-lg p-4 max-h-48 overflow-y-auto bg-gray-50">
                      {departments.length === 0 ? (
                        <p className="text-red-600 text-sm">No departments available. Add departments first.</p>
                      ) : (
                        departments.map((dept) => (
                          <label
                            key={dept._id}
                            className="flex items-center mb-2 cursor-pointer hover:bg-gray-100 p-1 rounded transition"
                          >
                            <input
                              type="checkbox"
                              checked={formData.departments.includes(dept._id)}
                              onChange={() => handleDeptSelect(dept._id)}
                              disabled={saving}
                              className="mr-3 h-5 w-5 text-blue-600 rounded"
                            />
                            <span className="text-gray-700">
                              {dept.name} ({dept.code || '-'})
                            </span>
                          </label>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                      disabled={saving}
                      className="h-5 w-5 text-blue-600 rounded mr-3"
                    />
                    <label className="text-sm font-medium text-gray-700">
                      Activate election immediately (override date checks)
                    </label>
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
                      disabled={
                        saving ||
                        !formData.title ||
                        !formData.startDate ||
                        !formData.endDate ||
                        formData.departments.length === 0
                      }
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
                      {editingElection ? 'Update Election' : 'Create Election'}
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

export default ElectionsPage;