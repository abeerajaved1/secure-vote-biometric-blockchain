// backend/server.js
require("dotenv").config();
const express = require("express");
const session = require("express-session");
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const mongoose = require("mongoose");
const cors = require("cors");
const nodemailer = require("nodemailer");
const helmet = require("helmet");
const morgan = require("morgan");

// ────────────────────────────────────────────────
//                  ROUTES & CONTROLLERS
// ────────────────────────────────────────────────
const adminRoutes = require('./routes/adminRoutes');
const biometricRoutes = require("./routes/biometricRoutes");
const biometricAuthRoutes = require("./routes/biometricAuthRoutes");
const studentRequestRoutes = require('./routes/studentRequestRoutes');

// Secure vote controller (with 3FA)
const voteController = require('./controllers/voteController');

// Models
const Voter = require("./models/Voter");

// Services
const faceRecognitionService = require("./services/faceRecognitionService");
const fingerprintService = require("./services/fingerprintService");
const blockchainService = require("./services/blockchainService");

const app = express();

// ────────────────────────────────────────────────
//                  ENVIRONMENT CHECK
// ────────────────────────────────────────────────
console.log("┌───────────────────────────────────────────────┐");
console.log("│             Voting System Backend             │");
console.log("└───────────────────────────────────────────────┘");
console.log("Environment variables:");
console.log(`  PORT                        → ${process.env.PORT || '(default 5000)'}`);
console.log(`  MONGO_URI                   → ${process.env.MONGO_URI ? 'present' : 'MISSING!'}`);
console.log(`  GOOGLE_CLIENT_ID            → ${process.env.GOOGLE_CLIENT_ID ? 'present' : 'MISSING!'}`);
console.log(`  GOOGLE_CLIENT_SECRET        → ${process.env.GOOGLE_CLIENT_SECRET ? 'present' : 'MISSING!'}`);
console.log(`  EMAIL_USER                  → ${process.env.EMAIL_USER || '(not set)'}`);
console.log(`  EMAIL_PASS                  → ${process.env.EMAIL_PASS ? 'present' : 'MISSING!'}`);
console.log(`  FRONTEND_URL                → ${process.env.FRONTEND_URL || 'http://localhost:3000 (default)'}`);
console.log("");

// ────────────────────────────────────────────────
//                  SECURITY & LOGGING
// ────────────────────────────────────────────────
app.use(helmet());
app.use(morgan('dev')); // change to 'combined' in production

// ────────────────────────────────────────────────
//                  CORS
// ────────────────────────────────────────────────
const allowedOrigins = [
  process.env.FRONTEND_URL || "http://localhost:3000",
  "http://localhost:3001", // dev fallback
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

// ────────────────────────────────────────────────
//                  BODY PARSERS + TRUST PROXY
// ────────────────────────────────────────────────
app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ────────────────────────────────────────────────
//                  SESSION CONFIG
// ────────────────────────────────────────────────
app.use(session({
  secret: process.env.SESSION_SECRET || "super-secret-voting-key-2025",
  resave: false,
  saveUninitialized: false,
  name: 'votingSession',
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000, // 1 day
    httpOnly: true,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  },
}));

app.use(passport.initialize());
app.use(passport.session());

// ────────────────────────────────────────────────
//                  PASSPORT SERIALIZATION
// ────────────────────────────────────────────────
passport.serializeUser((user, done) => done(null, user._id));

passport.deserializeUser(async (id, done) => {
  try {
    const user = await Voter.findById(id);
    done(null, user);
  } catch (err) {
    done(err);
  }
});

// ────────────────────────────────────────────────
//                  GOOGLE STRATEGY
// ────────────────────────────────────────────────
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL || "http://localhost:5000/api/auth/google/callback",
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value?.toLowerCase().trim();
        if (!email) return done(new Error("No email from Google"));

        let user = await Voter.findOne({ googleId: profile.id });

        if (!user) {
          user = new Voter({
            googleId: profile.id,
            name: profile.displayName || "Google User",
            email,
            emailVerified: false,
          });
          await user.save();
          console.log(`New Google user created: ${email}`);
        } else {
          console.log(`Returning existing Google user: ${email}`);
        }

        return done(null, user);
      } catch (err) {
        console.error("Google strategy error:", err.message);
        return done(err);
      }
    }
  )
);

// ────────────────────────────────────────────────
//                  NODEMAILER
// ────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  tls: { rejectUnauthorized: false },
});

transporter.verify((error) => {
  if (error) console.error("SMTP verification failed:", error.message);
  else console.log("SMTP Gmail → READY");
});

// ────────────────────────────────────────────────
//                  HELPERS
// ────────────────────────────────────────────────
const connectDB = async () => {
  console.log("Connecting to MongoDB...");
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB connected → ${mongoose.connection.host}`);
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    throw err;
  }
};

const initializeServices = async () => {
  console.log("Initializing biometric & blockchain services...");
  try {
    await faceRecognitionService.loadModels();
    console.log("  ✓ Face recognition models loaded");
  } catch (e) {
    console.warn("  ✗ Face models failed:", e.message);
  }

  try {
    await blockchainService.initialize();
    console.log("  ✓ Blockchain initialized");
  } catch (e) {
    console.warn("  ✗ Blockchain init failed:", e.message);
  }
};

// ────────────────────────────────────────────────
//                  SAFE STARTUP
// ────────────────────────────────────────────────
(async () => {
  try {
    console.log("Server startup initiated...");

    // 1. Database
    await connectDB();

    // 2. Services
    await initializeServices();

    // 3. Basic status endpoint
    app.get("/", (req, res) => {
      res.json({ status: "online", message: "Voting Backend", time: new Date() });
    });

    // ────────────────────────────────────────────────
    //                  GOOGLE AUTH ROUTES
    // ────────────────────────────────────────────────
    app.get(
      "/api/auth/google",
      passport.authenticate("google", { scope: ["profile", "email"] })
    );

    app.get(
      "/api/auth/google/callback",
      passport.authenticate("google", {
        failureRedirect: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/?error=google_failed`,
      }),
      async (req, res) => {
        try {
          const user = req.user;
          const token = require('crypto').randomBytes(32).toString("hex");

          await Voter.findOneAndUpdate(
            { _id: user._id },
            {
              magicToken: token,
              magicExpires: Date.now() + 15 * 60 * 1000,
              emailVerified: false,
            }
          );

          const frontendBase = process.env.FRONTEND_URL || 'http://localhost:3000';
          const confirmLink = `${frontendBase}/confirm-email?token=${token}`;

          await transporter.sendMail({
            from: `"Voting System" <${process.env.EMAIL_USER}>`,
            to: user.email,
            subject: "Verify Your Email – Voting System",
            html: `
              <h2>Welcome to Secure Voting!</h2>
              <p>Click the link below to verify your email:</p>
              <p><a href="${confirmLink}" style="padding:12px 24px; background:#4285F4; color:white; text-decoration:none; border-radius:6px;">Verify Email</a></p>
              <p>This link expires in 15 minutes.</p>
              <p>If you didn't request this, ignore this email.</p>
            `,
          });

          console.log(`Verification email sent to ${user.email}`);
          res.redirect(`${frontendBase}/email-sent`);
        } catch (err) {
          console.error("Google callback error:", err);
          res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:3000'}/?error=callback_failed`);
        }
      }
    );

    // ────────────────────────────────────────────────
    //                  OTHER AUTH ROUTES
    // ────────────────────────────────────────────────
    app.get("/api/auth/confirm-email", async (req, res) => {
      const { token } = req.query;
      if (!token) return res.status(400).json({ success: false, message: "No token provided" });

      try {
        const user = await Voter.findOne({
          magicToken: token,
          magicExpires: { $gt: Date.now() },
        });

        if (!user) {
          return res.status(400).json({ success: false, message: "Invalid or expired token" });
        }

        user.emailVerified = true;
        user.magicToken = undefined;
        user.magicExpires = undefined;
        await user.save();

        req.login(user, (err) => {
          if (err) {
            console.error("Session login error during confirm:", err);
            return res.status(500).json({ success: false, message: "Session error" });
          }
          res.json({ success: true, message: "Email verified. You are now logged in." });
        });
      } catch (err) {
        console.error("Confirm email error:", err);
        res.status(500).json({ success: false, message: "Server error" });
      }
    });

    app.get("/api/auth/me", (req, res) => {
      if (!req.user) {
        return res.status(401).json({ user: null });
      }

      const { _id, name, email, emailVerified, biometricRegistered, googleId } = req.user;
      res.json({
        success: true,
        user: { _id, name, email, emailVerified, biometricRegistered, googleId },
      });
    });

    // Test Email
    app.get("/api/test-email", async (req, res) => {
      try {
        await transporter.sendMail({
          from: process.env.EMAIL_USER,
          to: process.env.EMAIL_USER,
          subject: "Test Email " + new Date().toLocaleString(),
          text: "SMTP is working!",
        });
        res.json({ success: true, message: "Test email sent successfully" });
      } catch (err) {
        res.status(500).json({ success: false, message: err.message });
      }
    });

    // ────────────────────────────────────────────────
    //                  ROUTE MOUNTING (ORDER MATTERS!)
    // ────────────────────────────────────────────────
    app.use('/api/admin', adminRoutes);
    app.use('/api/student-requests', studentRequestRoutes);

    // IMPORTANT: Secure vote routes with 3FA (replaces old voteRoutes)
  const voteRouter = require('./routes/voteRouter');
app.use('/api/vote', voteRouter);

    app.use("/api/biometric", biometricRoutes);
    app.use("/api/auth/biometric", biometricAuthRoutes);

    // 404 handler (must be last)
    app.use((req, res) => {
      res.status(404).json({ success: false, message: "Route not found" });
    });

    // ────────────────────────────────────────────────
    //                  START SERVER
    // ────────────────────────────────────────────────
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
      console.log(`\nServer running successfully → http://localhost:${PORT}`);
      console.log(`Frontend expected at: ${process.env.FRONTEND_URL || 'http://localhost:3000'}`);
      console.log("Secure voting routes active at /api/vote");
      console.log("Ready for biometric-protected voting!\n");
    });
  } catch (err) {
    console.error("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.error("STARTUP FAILED – SERVER NOT STARTED");
    console.error(err.message || err);
    console.error("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    process.exit(1);
  }
})();