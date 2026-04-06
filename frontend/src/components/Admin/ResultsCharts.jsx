// src/components/Admin/ResultsCharts.jsx
import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LabelList,
} from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function ResultsCharts({
  totalStudents = 0,
  votedStudents = 0,
  turnoutPercentage = 0,
  contestants = [], // array of { fullName, votes/voteCount, position }
  departmentName = 'Department',
}) {
  // Normalize contestants data - handle both 'votes' and 'voteCount' field names
  const normalizedContestants = contestants.map(c => ({
    ...c,
    votes: c.votes !== undefined ? c.votes : (c.voteCount || 0), // ← HANDLE BOTH FIELD NAMES
    voteCount: c.voteCount !== undefined ? c.voteCount : (c.votes || 0)
  }));

  // Data for turnout bar chart
  const turnoutData = [
    { name: 'Voted', value: votedStudents, fill: '#10b981' },
    { name: 'Not Voted', value: totalStudents - votedStudents, fill: '#ef4444' },
  ];

  // Data for pie chart (vote distribution) - use normalized votes
  const voteDistribution = normalizedContestants.map((c, index) => ({
    name: c.fullName,
    value: c.votes || 0, // ← Use normalized votes
    fill: COLORS[index % COLORS.length],
  }));

  // Find winner using normalized votes
  const winner = normalizedContestants.length > 0
    ? normalizedContestants.reduce((prev, curr) => ((curr.votes || 0) > (prev.votes || 0) ? curr : prev), normalizedContestants[0])
    : null;

  const hasVotes = normalizedContestants.some(c => (c.votes || 0) > 0);

  return (
    <div className="space-y-10 pb-10">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-md border border-gray-200 hover:shadow-lg transition-shadow">
          <h3 className="text-lg font-semibold text-gray-700 mb-2">Total Registered Students</h3>
          <p className="text-4xl font-bold text-blue-700">{totalStudents.toLocaleString()}</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-md border border-gray-200 hover:shadow-lg transition-shadow">
          <h3 className="text-lg font-semibold text-gray-700 mb-2">Students Who Voted</h3>
          <p className="text-4xl font-bold text-green-700">{votedStudents.toLocaleString()}</p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-md border border-gray-200 hover:shadow-lg transition-shadow">
          <h3 className="text-lg font-semibold text-gray-700 mb-2">Voter Turnout</h3>
          <p className="text-4xl font-bold text-purple-700">
            {turnoutPercentage.toFixed(1)}%
            <span className="text-xl font-normal text-gray-500 ml-2">
              ({votedStudents}/{totalStudents})
            </span>
          </p>
        </div>
      </div>

      {/* Winner Announcement */}
      {winner && (winner.votes || 0) > 0 && (
        <div className="bg-gradient-to-r from-yellow-50 to-amber-50 border-l-4 border-yellow-500 p-6 rounded-xl shadow-sm">
          <div className="flex items-center gap-4">
            <div className="text-5xl">🏆</div>
            <div>
              <h3 className="text-2xl font-bold text-yellow-800">Current Leader</h3>
              <p className="text-lg text-gray-800 mt-1">
                <span className="font-semibold text-yellow-700 text-2xl">{winner.fullName}</span>
                {' '}
                <span className="text-gray-600">({winner.position})</span>
                {' '}with{' '}
                <span className="font-bold text-yellow-700 text-2xl">{(winner.votes || 0).toLocaleString()}</span>
                {' '}votes
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Turnout Bar Chart */}
        <div className="bg-white p-6 rounded-xl shadow-md border border-gray-200">
          <h3 className="text-xl font-semibold text-gray-800 mb-6 text-center">
            Voter Turnout – {departmentName}
          </h3>

          {totalStudents === 0 ? (
            <div className="h-72 flex items-center justify-center text-gray-500">
              No students registered yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={turnoutData} margin={{ top: 30, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" stroke="#6b7280" />
                <YAxis stroke="#6b7280" />
                <Tooltip
                  contentStyle={{ backgroundColor: '#f9fafb', borderRadius: '8px', border: '1px solid #e5e7eb' }}
                />
                <Legend verticalAlign="top" height={36} />
                <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                  {turnoutData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                  <LabelList
                    dataKey="value"
                    position="top"
                    fontSize={14}
                    fill="#374151"
                    formatter={(value) => `${value} (${((value / Math.max(totalStudents, 1)) * 100).toFixed(1)}%)`}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Vote Distribution Pie Chart */}
        <div className="bg-white p-6 rounded-xl shadow-md border border-gray-200">
          <h3 className="text-xl font-semibold text-gray-800 mb-6 text-center">
            Vote Distribution – {departmentName}
          </h3>

          {!hasVotes ? (
            <div className="h-72 flex items-center justify-center text-gray-500">
              No votes cast yet in this election
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={360}>
              <PieChart>
                <Pie
                  data={voteDistribution}
                  cx="50%"
                  cy="50%"
                  labelLine={true}
                  outerRadius={130}
                  innerRadius={60}
                  dataKey="value"
                  label={({ name, percent }) =>
                    percent > 0.03 ? `${name.split(' ')[0]} ${(percent * 100).toFixed(1)}%` : ''
                  }
                >
                  {voteDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} stroke="#fff" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#f9fafb', borderRadius: '8px', border: '1px solid #e5e7eb' }}
                  formatter={(value) => [value, 'Votes']}
                />
                <Legend
                  layout="horizontal"
                  verticalAlign="bottom"
                  align="center"
                  wrapperStyle={{ paddingTop: '20px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Contestants Table */}
      {normalizedContestants.length > 0 && (
        <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
          <div className="bg-gradient-to-r from-indigo-50 to-purple-50 px-6 py-4 border-b border-gray-200">
            <h3 className="text-xl font-bold text-gray-800">Detailed Results</h3>
          </div>
          <div className="divide-y divide-gray-200">
            {normalizedContestants
              .sort((a, b) => (b.votes || 0) - (a.votes || 0))
              .map((contestant, index) => (
                <div key={contestant._id || index} className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold">
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{contestant.fullName}</p>
                      <p className="text-sm text-gray-600">{contestant.position}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-gray-900">{(contestant.votes || 0).toLocaleString()}</p>
                    <p className="text-sm text-gray-500">votes</p>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}