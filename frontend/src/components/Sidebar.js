import React from 'react';
import './Sidebar.css';

const Sidebar = () => {
  return (
    <div className="sidebar">
      <div className="logo">election<span>runner</span></div>
      <ul className="nav-list">
        <li className="active">Overview</li>
        <li>Results</li>
        <li>Fraud Analysis</li>
        <li>Voters</li>
        <li>Settings</li>
      </ul>
      <div className="account">
        <p>DASHBOARD</p>
        <p>ACCOUNT SETTINGS</p>
        <p>MOBILE APP</p>
      </div>
    </div>
  );
};

export default Sidebar;
