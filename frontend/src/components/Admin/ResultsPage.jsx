// src/components/Admin/ResultsPage.jsx
import { useState, useEffect } from 'react';
import SidebarAdmin from './SidebarAdmin';
import { useNavigate } from 'react-router-dom';
import adminApi from '../../services/adminApi';
import ResultsCharts from './ResultsCharts'; // Assuming this is in the same folder

const ResultsPage = () => {
  const [elections, setElections] = useState([]);
  const [selectedElection, setSelectedElection] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const navigate = useNavigate();

  useEffect(() => {
    fetchElections();
  }, []);

  const fetchElections = async () => {
    try {
      const response = await adminApi.get('/elections');
      if (response.data.success) {
        setElections(response.data.data || []);
      } else {
        setError(response.data.message || 'Failed to load elections');
      }
    } catch (err) {
      console.error('Failed to fetch elections:', err);
      if (err.response?.status === 401) {
        navigate('/admin/login');
      } else {
        setError('Could not load elections. Please try again.');
      }
    }
  };

  const fetchResults = async (electionId) => {
    if (!electionId) {
      setResults(null);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await adminApi.get(`/results/${electionId}`);
      if (response.data.success) {
        setResults(response.data.data);
      } else {
        setError(response.data.message || 'Failed to load results');
      }
    } catch (err) {
      console.error('Failed to fetch results:', err);
      setError(err.response?.data?.message || 'Could not load election results');
    } finally {
      setLoading(false);
    }
  };

  const handleElectionChange = (e) => {
    const electionId = e.target.value;
    setSelectedElection(electionId);
    fetchResults(electionId);
  };

  const exportToCSV = () => {
    if (!results) return;

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Department,Position,Candidate,Votes,Percentage\n";

    results.results.forEach((dept) => {
      dept.contestants.forEach((contestant) => {
        const percentage = dept.totalVotes > 0 
          ? ((contestant.voteCount / dept.totalVotes) * 100).toFixed(2)
          : 0;
        csvContent += `"${dept.department.name}","${contestant.position}","${contestant.fullName}",${contestant.voteCount},${percentage}%\n`;
      });
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `election_results_${selectedElection || 'all'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setToast({
      show: true,
      message: 'Results exported as CSV!',
      type: 'success',
    });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  const getWinner = (contestants) => {
    if (!contestants || contestants.length === 0) return null;
    return contestants.reduce((prev, curr) => 
      (curr.voteCount > prev.voteCount) ? curr : prev
    );
  };

  // Auto-dismiss toast
  useEffect(() => {
    if (toast.show) {
      const timer = setTimeout(() => {
        setToast({ show: false, message: '', type: 'success' });
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [toast.show]);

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
            <h2 className="text-3xl font-bold text-gray-900">Election Results</h2>
            <p className="text-gray-600 mt-1">View detailed voting statistics and export data</p>
          </div>

          {results && (
            <button
              onClick={exportToCSV}
              className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition flex items-center gap-2 shadow-sm"
            >
              <span>📥</span> Export to CSV
            </button>
          )}
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-5 rounded-lg mb-6">
            {error}
          </div>
        )}

        {/* Election Selector */}
        <div className="bg-white p-6 rounded-xl shadow-md border border-gray-200 mb-8">
          <label className="block text-sm font-medium text-gray-700 mb-3">
            Select Election to View Results
          </label>
          <select
            className="w-full md:w-96 border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-60"
            value={selectedElection}
            onChange={handleElectionChange}
            disabled={loading || elections.length === 0}
          >
            <option value="">-- Choose an election --</option>
            {elections.map((election) => (
              <option key={election._id} value={election._id}>
                {election.title} (
                {new Date(election.startDate).toLocaleDateString('en-PK')} –{' '}
                {new Date(election.endDate).toLocaleDateString('en-PK')})
              </option>
            ))}
          </select>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="animate-spin rounded-full h-14 w-14 border-t-4 border-blue-600 border-solid"></div>
            <p className="mt-6 text-lg text-gray-600 font-medium">
              Loading election results...
            </p>
          </div>
        )}

        {/* No Results Selected */}
        {!loading && !results && !error && (
          <div className="bg-white rounded-xl shadow-lg p-12 text-center max-w-4xl mx-auto">
            <h3 className="text-2xl font-semibold text-gray-700 mb-4">
              No Election Selected
            </h3>
            <p className="text-gray-600 text-lg">
              Please choose an election from the dropdown above to view detailed results.
            </p>
          </div>
        )}

        {/* Results Content */}
        {!loading && results && (
          <div className="space-y-10">
            {/* Charts Component */}
            <ResultsCharts
              totalStudents={results.totalStudents || 0}
              votedStudents={results.totalVotes || 0}
              turnoutPercentage={
                results.totalStudents > 0
                  ? (results.totalVotes / results.totalStudents) * 100
                  : 0
              }
              contestants={results.results.flatMap((dept) => dept.contestants || [])}
              departmentName="All Departments"
            />

            {/* Election Summary Card */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl shadow-md p-8 border border-blue-100">
              <h3 className="text-2xl font-bold text-gray-900 mb-6">
                {results.election.title}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-lg shadow-sm">
                  <p className="text-sm text-gray-600 mb-1">Total Votes Cast</p>
                  <p className="text-4xl font-bold text-blue-700">
                    {results.totalVotes.toLocaleString()}
                  </p>
                </div>
                <div className="bg-white p-6 rounded-lg shadow-sm">
                  <p className="text-sm text-gray-600 mb-1">Participating Departments</p>
                  <p className="text-4xl font-bold text-indigo-700">
                    {results.results.length}
                  </p>
                </div>
                <div className="bg-white p-6 rounded-lg shadow-sm">
                  <p className="text-sm text-gray-600 mb-1">Total Candidates</p>
                  <p className="text-4xl font-bold text-purple-700">
                    {results.results.reduce((acc, dept) => acc + (dept.contestants?.length || 0), 0)}
                  </p>
                </div>
              </div>
            </div>

            {/* Per-Department Results */}
            <div className="space-y-8">
              {results.results.map((deptResult) => {
                const winner = getWinner(deptResult.contestants);

                return (
                  <div
                    key={deptResult.department._id}
                    className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-200"
                  >
                    {/* Department Header */}
                    <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-6 py-5 border-b">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div>
                          <h3 className="text-xl font-bold text-gray-900">
                            {deptResult.department.name} ({deptResult.department.code})
                          </h3>
                          <p className="text-sm text-gray-600 mt-1">
                            Total Votes: <span className="font-semibold">{deptResult.totalVotes}</span>
                          </p>
                        </div>
                        {winner && (
                          <div className="bg-yellow-100 text-yellow-800 px-4 py-2 rounded-lg text-sm font-medium">
                            Winner: {winner.fullName} ({winner.voteCount} votes)
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Candidates List */}
                    <div className="p-6 space-y-6">
                      {deptResult.contestants.map((contestant) => {
                        const percentage =
                          deptResult.totalVotes > 0
                            ? (contestant.voteCount / deptResult.totalVotes) * 100
                            : 0;
                        const isWinner = winner && winner._id === contestant._id;

                        return (
                          <div
                            key={contestant._id}
                            className={`p-5 rounded-lg border transition-all ${
                              isWinner
                                ? 'border-yellow-400 bg-yellow-50/50 shadow-sm'
                                : 'border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              {/* Candidate Info */}
                              <div className="flex items-center gap-4 flex-1">
                                {contestant.photoUrl ? (
                                  <img
                                    src={contestant.photoUrl}
                                    alt={contestant.fullName}
                                    className="w-16 h-16 rounded-full object-cover ring-2 ring-gray-200"
                                    onError={(e) => (e.target.src = 'https://via.placeholder.com/64?text=?')}
                                  />
                                ) : (
                                  <div className="w-16 h-16 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 font-bold text-xl">
                                    {contestant.fullName?.charAt(0) || '?'}
                                  </div>
                                )}

                                <div>
                                  <p className="font-bold text-lg text-gray-900">
                                    {contestant.fullName}
                                    {isWinner && (
                                      <span className="ml-3 text-yellow-600 font-semibold">👑 Winner</span>
                                    )}
                                  </p>
                                  <p className="text-sm text-gray-600">{contestant.position}</p>
                                </div>
                              </div>

                              {/* Votes & Percentage */}
                              <div className="text-right min-w-[120px]">
                                <p className="text-3xl font-bold text-gray-900">
                                  {contestant.voteCount}
                                </p>
                                <p className="text-sm text-gray-500">votes</p>
                                <p className="text-sm font-medium mt-1 text-gray-700">
                                  {percentage.toFixed(1)}%
                                </p>
                              </div>
                            </div>

                            {/* Progress Bar */}
                            <div className="mt-4">
                              <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                                <div
                                  className={`h-3 rounded-full transition-all duration-500 ${
                                    isWinner ? 'bg-yellow-500' : 'bg-blue-600'
                                  }`}
                                  style={{ width: `${percentage}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ResultsPage;