import React from "react";
import "./VotePage.css";
import { useNavigate } from "react-router-dom";

const VotePage = () => {
  const navigate = useNavigate(); // ✅ Fix: declare navigate

  const handleVote = (candidate) => {
    alert(`You voted for ${candidate}!`);
    // Here you can add API call or state update for voting
  };

  return (
    <div className="vote-container">
      <h1>Vote for Your Candidate</h1>
      <p>Cast your vote and watch the live results!</p>

      {/* Candidate Cards */}
      <div className="candidate-grid">
        {/* Candidate A */}
        <div className="candidate-card">
          <img
            src="https://cdn3d.iconscout.com/3d/premium/thumb/man-avatar-6299536-5187870.png"
            alt="Candidate A"
          />
          <h3>Candidate A</h3>
          <button onClick={() => handleVote("Candidate A")}>Vote for A</button>
        </div>

        {/* Candidate B */}
        <div className="candidate-card">
          <img
            src="https://cdn3d.iconscout.com/3d/premium/thumb/girl-avatar-6299540-5187874.png"
            alt="Candidate B"
          />
          <h3>Candidate B</h3>
          <button onClick={() => handleVote("Candidate B")}>Vote for B</button>
        </div>

        {/* Candidate C */}
        <div className="candidate-card">
          <img
            src="https://cdn3d.iconscout.com/3d/premium/thumb/businessman-avatar-6299543-5187877.png"
            alt="Candidate C"
          />
          <h3>Candidate C</h3>
          <button onClick={() => handleVote("Candidate C")}>Vote for C</button>
        </div>
      </div>

      {/* Live Result Button at Bottom Center */}
      <div style={{ textAlign: "center", marginTop: "20px" }}>
        <button
          onClick={() => navigate("/live-results")}
          className="liveButton"
        >
          Live Result
        </button>
      </div>
    </div>
  );
};

export default VotePage;
