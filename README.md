# SecureVote - Biometric Blockchain Voting System

A secure, transparent, and tamper-proof voting platform for universities using **3-Factor Biometric Authentication** and **Blockchain technology**.



## ✨ Features

- **3-Factor Authentication**: Face Recognition + Hand Geometry + Blink Detection
- **Blockchain Voting**: Votes are stored immutably on Polygon Amoy Testnet
- **Department-wise Elections**: Students can only vote for candidates in their own department
- **Real-time Results Dashboard**: Live voting results with beautiful charts
- **Admin Panel**: Full control to manage elections, departments, candidates, and student approvals
- **Student Approval System**: Admin must approve student profiles before voting
- **Secure Google Login** with email verification

## 🛠️ Tech Stack

**Frontend**: React.js, Tailwind CSS  
**Backend**: Node.js, Express.js, MongoDB  
**Biometrics**: Face-API.js + Canvas  
**Blockchain**: Ethers.js + Polygon Amoy Testnet  
**Authentication**: JWT, Google OAuth, Express Session  

## 📸 Screenshots

*(Add your screenshots here after uploading them to the repository)*
### Home Page
![Admin Dashboard](screenshots/home-page.jpeg)

### Admin Dashboard
![Admin Dashboard](screenshots/admin-dashboard.jpeg)

### Biometric Verification
![Face + Hand Verification](screenshots/biometric-verification.jpeg)

### Voting Interface
![Voting Page](screenshots/authentication-page.jpeg)

### Live Results
![Election Results](screenshots/results-page.jpeg)

## 🚀 How to Run Locally

### 1. Clone the Repository
```bash
git clone https://github.com/abeerajaved1/secure-vote-biometric-blockchain.git
cd secure-vote-biometric-blockchain




cd Backend
npm install
# Create environment file
cp .env.example .env
# → Edit .env file and add your credentials (MongoDB URI, Google OAuth, etc.)
npm start

Frontend Setup
cd ../Frontend
npm install
npm start


Open http://localhost:3000 to view the application.



🔧 Credentials Setup
After copying .env.example to .env, fill in the following:

MONGO_URI → Your MongoDB connection string
GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET → From Google Cloud Console
JWT_SECRET → Any strong random string
BLOCKCHAIN_PRIVATE_KEY → Your Polygon Amoy testnet private key
EMAIL_USER & EMAIL_PASS → Gmail + App Password for email verification



This project combines AI Biometrics with Blockchain to create a secure digital voting system for educational institutions.
Made by Abeera Javed