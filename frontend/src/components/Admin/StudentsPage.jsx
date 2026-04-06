// src/components/Admin/StudentsPage.jsx
import { useState, useEffect } from 'react';
import SidebarAdmin from './SidebarAdmin';
import { useNavigate } from 'react-router-dom';
import adminApi from '../../services/adminApi';

const StudentsPage = () => {
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [showModal, setShowModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingStudent, setEditingStudent] = useState(null);

  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    rollNumber: '',
    department: '',
    classBatch: '',
  });

  const [bulkData, setBulkData] = useState('');

  useEffect(() => {
    fetchDepartments();
  }, []);

  useEffect(() => {
    fetchStudents();
  }, [selectedDept, selectedClass, searchTerm]);

  const fetchDepartments = async () => {
    try {
      const response = await adminApi.get('/departments');
      if (response.data.success) {
        setDepartments(response.data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch departments:', err);
      setError('Could not load departments');
    }
  };

  const fetchClasses = async (deptId) => {
    if (!deptId) {
      setClasses([]);
      return;
    }

    try {
      const response = await adminApi.get(`/classes?departmentId=${deptId}`);
      if (response.data.success) {
        setClasses(response.data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch classes:', err);
    }
  };

  const fetchStudents = async () => {
    try {
      setLoading(true);
      setError('');

      let url = '/students?';
      if (selectedDept) url += `departmentId=${selectedDept}&`;
      if (selectedClass) url += `classId=${selectedClass}&`;
      if (searchTerm.trim()) url += `search=${encodeURIComponent(searchTerm.trim())}`;

      const response = await adminApi.get(url);

      if (response.data.success) {
        setStudents(response.data.data || []);
      } else {
        setError(response.data.message || 'Failed to load students');
      }
    } catch (err) {
      console.error('Failed to fetch students:', err);
      if (err.response?.status === 401) {
        navigate('/admin/login');
      } else {
        setError('Could not load students. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeptChange = (deptId) => {
    setSelectedDept(deptId);
    setFormData({ ...formData, department: deptId, classBatch: '' });
    setSelectedClass('');
    if (deptId) {
      fetchClasses(deptId);
    } else {
      setClasses([]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    setSaving(true);
    setError('');

    try {
      if (editingStudent) {
        await adminApi.put(`/students/${editingStudent._id}`, formData);
      } else {
        await adminApi.post('/students', formData);
      }

      setShowModal(false);
      setEditingStudent(null);
      resetForm();
      fetchStudents();

      setToast({
        show: true,
        message: editingStudent ? 'Student updated successfully' : 'Student added successfully',
        type: 'success',
      });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
    } catch (err) {
      const msg = err.response?.data?.message || 'Operation failed';
      setError(msg);
      setToast({ show: true, message: msg, type: 'error' });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
    } finally {
      setSaving(false);
    }
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    if (saving || !bulkData.trim()) return;

    setSaving(true);

    try {
      const lines = bulkData.trim().split('\n');
      const studentsToImport = lines
        .map((line) => {
          const [fullName, email, rollNumber] = line.split(',').map((s) => s.trim());
          if (!fullName || !email || !rollNumber) return null;
          return { fullName, email, rollNumber };
        })
        .filter(Boolean);

      if (studentsToImport.length === 0) {
        throw new Error('No valid student data found');
      }

      await adminApi.post('/students/bulk', {
        students: studentsToImport,
        department: selectedDept,
        classBatch: selectedClass,
      });

      setShowBulkModal(false);
      setBulkData('');
      fetchStudents();

      setToast({
        show: true,
        message: `${studentsToImport.length} students imported successfully!`,
        type: 'success',
      });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3500);
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Bulk import failed';
      setToast({ show: true, message: msg, type: 'error' });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setFormData({
      fullName: '',
      email: '',
      rollNumber: '',
      department: '',
      classBatch: '',
    });
  };

  const handleEdit = (student) => {
    setEditingStudent(student);
    setFormData({
      fullName: student.fullName,
      email: student.email,
      rollNumber: student.rollNumber,
      department: student.department?._id || '',
      classBatch: student.classBatch?._id || '',
    });

    if (student.department?._id) {
      fetchClasses(student.department._id);
    }
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this student?')) return;

    try {
      await adminApi.delete(`/students/${id}`);
      fetchStudents();

      setToast({
        show: true,
        message: 'Student deleted successfully',
        type: 'success',
      });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete student';
      setToast({ show: true, message: msg, type: 'error' });
      setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
    }
  };

  return (
    <div className="flex min-h-screen bg-gray-100">
      <SidebarAdmin />

      <div className="flex-1 p-6 md:p-8 lg:p-10 overflow-auto">
        {/* Toast Notification */}
        {toast.show && (
          <div
            className={`fixed top-6 right-6 z-50 px-6 py-4 rounded-xl shadow-2xl text-white flex items-center gap-3 transition-all duration-300 transform ${
              toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
            }`}
          >
            {toast.type === 'success' ? '✅' : '❌'} {toast.message}
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
          <div>
            <h2 className="text-3xl font-bold text-gray-900">Students Management</h2>
            <p className="text-gray-600 mt-1">Add, edit, search, and bulk import students</p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowBulkModal(true)}
              className="bg-green-600 text-white px-5 py-2.5 rounded-lg hover:bg-green-700 transition shadow-sm"
            >
              Bulk Import
            </button>
            <button
              onClick={() => {
                setEditingStudent(null);
                resetForm();
                setShowModal(true);
              }}
              className="bg-blue-600 text-white px-5 py-2.5 rounded-lg hover:bg-blue-700 transition shadow-sm"
            >
              + Add Student
            </button>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-5 rounded-lg mb-6">
            {error}
          </div>
        )}

        {/* Filters */}
        <div className="bg-white p-6 rounded-xl shadow-md border border-gray-200 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Department
              </label>
              <select
                className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                value={selectedDept}
                onChange={(e) => handleDeptChange(e.target.value)}
              >
                <option value="">All Departments</option>
                {departments.map((dept) => (
                  <option key={dept._id} value={dept._id}>
                    {dept.name} ({dept.code || '-'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Class / Batch
              </label>
              <select
                className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                disabled={!selectedDept}
              >
                <option value="">All Classes</option>
                {classes.map((cls) => (
                  <option key={cls._id} value={cls._id}>
                    {cls.name} ({cls.batchYear || '-'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Search
              </label>
              <input
                type="text"
                placeholder="Name, email, or roll number..."
                className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="animate-spin rounded-full h-14 w-14 border-t-4 border-blue-600 border-solid"></div>
            <p className="mt-6 text-lg text-gray-600 font-medium">Loading students...</p>
          </div>
        ) : students.length === 0 ? (
          <div className="bg-white rounded-xl shadow-lg p-12 text-center max-w-4xl mx-auto">
            <h3 className="text-2xl font-semibold text-gray-700 mb-4">
              No Students Found
            </h3>
            <p className="text-gray-600 text-lg mb-6">
              {searchTerm || selectedDept || selectedClass
                ? 'Try adjusting your filters or search term.'
                : 'Get started by adding students using the buttons above.'}
            </p>
            <div className="flex justify-center gap-4">
              <button
                onClick={() => setShowBulkModal(true)}
                className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition"
              >
                Bulk Import
              </button>
              <button
                onClick={() => {
                  setEditingStudent(null);
                  resetForm();
                  setShowModal(true);
                }}
                className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition"
              >
                + Add First Student
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-200">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Roll Number
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Name
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Email
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Department
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Class / Batch
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {students.map((student) => (
                    <tr key={student._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-medium text-gray-900">{student.rollNumber}</td>
                      <td className="px-6 py-4 text-gray-800">{student.fullName}</td>
                      <td className="px-6 py-4 text-gray-600">{student.email}</td>
                      <td className="px-6 py-4">{student.department?.name || '-'}</td>
                      <td className="px-6 py-4">{student.classBatch?.name || '-'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => handleEdit(student)}
                          className="text-indigo-600 hover:text-indigo-800 mr-4"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(student._id)}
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

        {/* Add/Edit Student Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
              <div className="p-6 md:p-8">
                <h3 className="text-2xl font-bold text-gray-900 mb-6">
                  {editingStudent ? 'Edit Student' : 'Add New Student'}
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
                      onChange={(e) => handleDeptChange(e.target.value)}
                      disabled={saving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                    >
                      <option value="">Select Department</option>
                      {departments.map((dept) => (
                        <option key={dept._id} value={dept._id}>
                          {dept.name} ({dept.code || '-'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Class / Batch <span className="text-red-500">*</span>
                    </label>
                    <select
                      required
                      value={formData.classBatch}
                      onChange={(e) => setFormData({ ...formData, classBatch: e.target.value })}
                      disabled={!formData.department || saving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                    >
                      <option value="">Select Class</option>
                      {classes.map((cls) => (
                        <option key={cls._id} value={cls._id}>
                          {cls.name} ({cls.batchYear || '-'})
                        </option>
                      ))}
                    </select>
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
                      Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      pattern=".+@(gmail\.com|numl\.edu\.pk)$"
                      title="Email must end with @gmail.com or @numl.edu.pk"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value.toLowerCase() })}
                      disabled={saving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                      placeholder="student@numl.edu.pk or gmail"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Roll Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.rollNumber}
                      onChange={(e) => setFormData({ ...formData, rollNumber: e.target.value.toUpperCase() })}
                      disabled={saving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                      placeholder="e.g., BS-CS-2023-001"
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
                      disabled={saving || !formData.department || !formData.classBatch || !formData.fullName || !formData.email || !formData.rollNumber}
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
                      {editingStudent ? 'Update Student' : 'Add Student'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Bulk Import Modal */}
        {showBulkModal && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="p-6 md:p-8">
                <h3 className="text-2xl font-bold text-gray-900 mb-6">
                  Bulk Import Students (CSV Format)
                </h3>

                {error && (
                  <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4 mb-6 rounded-r">
                    {error}
                  </div>
                )}

                <form onSubmit={handleBulkSubmit} className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Department <span className="text-red-500">*</span>
                    </label>
                    <select
                      required
                      value={selectedDept}
                      onChange={(e) => handleDeptChange(e.target.value)}
                      disabled={saving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                    >
                      <option value="">Select Department</option>
                      {departments.map((dept) => (
                        <option key={dept._id} value={dept._id}>
                          {dept.name} ({dept.code || '-'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Class / Batch <span className="text-red-500">*</span>
                    </label>
                    <select
                      required
                      value={selectedClass}
                      onChange={(e) => setSelectedClass(e.target.value)}
                      disabled={!selectedDept || saving}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
                    >
                      <option value="">Select Class</option>
                      {classes.map((cls) => (
                        <option key={cls._id} value={cls._id}>
                          {cls.name} ({cls.batchYear || '-'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Student Data (one per line)
                      <span className="text-red-500">*</span>
                    </label>
                    <p className="text-sm text-gray-500 mb-2">
                      Format: <strong>Full Name,Email,Roll Number</strong><br />
                      Example:<br />
                      Ali Khan,ali.khan@numl.edu.pk,BS-CS-2023-001<br />
                      Sara Ahmed,sara.ahmed@gmail.com,BS-SE-2023-015
                    </p>
                    <textarea
                      rows="8"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm transition disabled:opacity-60"
                      placeholder="Full Name,Email,Roll Number&#10;John Doe,john.doe@numl.edu.pk,NUML-001&#10;Jane Smith,jane.smith@gmail.com,NUML-002"
                      value={bulkData}
                      onChange={(e) => setBulkData(e.target.value)}
                      disabled={saving}
                    />
                    {bulkData.trim() && (
                      <p className="mt-2 text-sm text-gray-600">
                        {bulkData.trim().split('\n').filter(line => line.trim()).length} students detected
                      </p>
                    )}
                  </div>

                  <div className="flex justify-end gap-4 pt-6 border-t">
                    <button
                      type="button"
                      onClick={() => setShowBulkModal(false)}
                      disabled={saving}
                      className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving || !selectedDept || !selectedClass || !bulkData.trim()}
                      className={`px-6 py-3 text-white font-medium rounded-lg transition flex items-center gap-2 ${
                        saving
                          ? 'bg-green-400 cursor-not-allowed'
                          : 'bg-green-600 hover:bg-green-700'
                      }`}
                    >
                      {saving && (
                        <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        </svg>
                      )}
                      Import Students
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

export default StudentsPage;