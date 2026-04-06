// src/components/Admin/SidebarAdmin.jsx
import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import adminApi from '../../services/adminApi';

const SidebarAdmin = () => {
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await adminApi.post('/logout');
      
      setToast({
        show: true,
        message: 'Logged out successfully',
        type: 'success',
      });
      
      setTimeout(() => {
        navigate('/admin/login');
      }, 1200);
    } catch (error) {
      console.error('Logout failed:', error);
      
      setToast({
        show: true,
        message: 'Logout failed. Redirecting anyway...',
        type: 'error',
      });
      
      setTimeout(() => {
        navigate('/admin/login');
      }, 1500);
    } finally {
      setLoggingOut(false);
    }
  };

  // Hide toast after 3 seconds
  React.useEffect(() => {
    if (toast.show) {
      const timer = setTimeout(() => {
        setToast({ show: false, message: '', type: 'success' });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [toast.show]);

  const menuItems = [
    { path: '/admin/dashboard', label: 'Dashboard', icon: '📊' },
    { path: '/admin/departments', label: 'Departments', icon: '🏢' },
    { path: '/admin/classes', label: 'Classes / Batches', icon: '📚' },
    { path: '/admin/students', label: 'Students', icon: '👨‍🎓' },
    { path: '/admin/elections', label: 'Elections', icon: '🗳️' },
    { path: '/admin/contestants', label: 'Contestants', icon: '🏆' },
    { path: '/admin/results', label: 'Results & Analytics', icon: '📈' },
  ];

  return (
    <>
      {/* Floating Toast */}
      {toast.show && (
        <div
          className={`fixed top-6 right-6 z-50 px-6 py-4 rounded-lg shadow-2xl text-white flex items-center gap-3 transition-all duration-300 transform ${
            toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
          }`}
        >
          {toast.type === 'success' ? '✅' : '❌'} {toast.message}
        </div>
      )}

      {/* Sidebar */}
      <div className="w-64 bg-gray-900 text-gray-100 min-h-screen flex flex-col shadow-2xl border-r border-gray-800">
        {/* Logo/Header */}
        <div className="p-6 border-b border-gray-800">
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Admin Panel
          </h1>
          <p className="text-sm text-gray-400 mt-1">Secure Voting System</p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-6 px-3 overflow-y-auto">
          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center px-4 py-3.5 mb-1 rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-blue-600/20 border-l-4 border-blue-500 text-white'
                    : 'text-gray-300 hover:bg-gray-800/70 hover:text-white'
                }`
              }
            >
              <span className="text-xl mr-4 w-8 text-center">{item.icon}</span>
              <span className="font-medium">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Logout Section */}
        <div className="p-4 border-t border-gray-800">
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className={`flex items-center w-full px-4 py-3 rounded-lg transition-all duration-200 ${
              loggingOut
                ? 'bg-red-900/30 text-red-300 cursor-not-allowed'
                : 'text-red-400 hover:bg-red-900/30 hover:text-red-300'
            }`}
          >
            <span className="text-xl mr-4">🚪</span>
            <span className="font-medium">
              {loggingOut ? 'Logging out...' : 'Logout'}
            </span>
            {loggingOut && (
              <svg
                className="animate-spin ml-3 h-5 w-5 text-red-400"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
            )}
          </button>
        </div>
      </div>
    </>
  );
};

export default SidebarAdmin;