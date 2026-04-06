// src/components/Admin/AdminDashboard.jsx
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SidebarAdmin from './SidebarAdmin';
import adminApi from '../../services/adminApi';   // ← Centralized admin API client

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [recentStudents, setRecentStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await adminApi.get('/dashboard-stats');

      if (response.data.success) {
        setStats(response.data.data.stats);
        setRecentStudents(response.data.data.recentStudents || []);
      } else {
        setError(response.data.message || 'Failed to load dashboard data');
      }
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);

      if (err.response?.status === 401) {
        setError('Session expired. Please log in again.');
        setTimeout(() => navigate('/admin/login'), 1800);
      } else {
        setError(
          err.response?.data?.message ||
          'Could not load dashboard. Please try again later.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ title, value, color }) => (
    <div className={`${color} rounded-lg p-6 text-white shadow-md transition-transform hover:scale-105`}>
      <h3 className="text-lg font-semibold opacity-90">{title}</h3>
      <p className="text-3xl font-bold mt-2">{value ?? '-'}</p>
    </div>
  );

  if (loading) {
    return (
      <div className="flex min-h-screen bg-gray-50">
        <SidebarAdmin />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-xl text-gray-600 animate-pulse">Loading dashboard...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-100">
      <SidebarAdmin />

      <div className="flex-1 p-6 md:p-8 overflow-auto">
        <h2 className="text-3xl font-bold text-gray-800 mb-8">Admin Dashboard</h2>

        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4 mb-6 rounded-r">
            {error}
          </div>
        )}

        {stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
            <StatCard title="Total Departments" value={stats.totalDepartments} color="bg-blue-600" />
            <StatCard title="Total Classes" value={stats.totalClasses} color="bg-emerald-600" />
            <StatCard title="Total Students" value={stats.totalStudents} color="bg-violet-600" />
            <StatCard title="Total Contestants" value={stats.totalContestants} color="bg-amber-600" />
            <StatCard title="Total Elections" value={stats.totalElections} color="bg-rose-600" />
            <StatCard title="Active Elections" value={stats.activeElections} color="bg-cyan-600" />
          </div>
        )}

        <div className="bg-white rounded-xl shadow-md p-6">
          <h3 className="text-xl font-semibold text-gray-800 mb-5">Recently Added Students</h3>

          {recentStudents.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Email
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Department
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Added On
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {recentStudents.map((student) => (
                    <tr key={student._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">{student.fullName}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-gray-600">{student.email}</td>
                      <td className="px-6 py-4 whitespace-nowrap">{student.department?.name || '-'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                        {new Date(student.createdAt).toLocaleDateString('en-PK')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">No students have been added yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;