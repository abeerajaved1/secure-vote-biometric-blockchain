// src/components/UserElectionResults.jsx
import React, { useState, useEffect } from 'react';
import ResultsCharts from './ResultsCharts'; // Reuse existing charts
import voteApi from '../services/voteApi';

export default function UserElectionResults({ userEmail }) {
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserResults = async () => {
      try {
        const res = await voteApi.get('/vote/my-department-results'); // New endpoint (see backend below)
        setResults(res.data.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchUserResults();
  }, []);

  if (loading) return <div className="text-center py-20">Loading your department results...</div>;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-4xl font-bold text-center mb-8 bg-gradient-to-r from-indigo-600 to-teal-500 bg-clip-text text-transparent">
        Your Department Election Results
      </h1>
      <ResultsCharts
        totalStudents={results?.totalStudents || 0}
        votedStudents={results?.totalVotes || 0}
        turnoutPercentage={results?.turnoutPercentage || 0}
        contestants={results?.contestants || []}
        departmentName={results?.departmentName || 'Your Department'}
      />
    </div>
  );
}