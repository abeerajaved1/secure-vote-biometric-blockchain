// Backend/routes/authRoutes.js
const express = require('express');
const nodemailer = require('nodemailer');
const router = express.Router();

// ────────────────────────────────────────────────
//          Nodemailer Gmail transporter (2024–2025 working config)
// ────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
  service: 'gmail',                     // ← recommended instead of host/port
  auth: {
    user: process.env.EMAIL_USER,       // should be your@gmail.com
    pass: process.env.EMAIL_PASS        // 16-character App Password — NO SPACES
  },
  // These two lines help in many restricted networks / corporate firewalls in Pakistan
  tls: {
    rejectUnauthorized: false
  },
  // Optional: increase timeout if you have slow/unstable connection
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 10000
});

// Very important: log connection status at startup
transporter.verify((error, success) => {
  if (error) {
    console.error("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.error(" SMTP CONNECTION FAILED — EMAILS WILL NOT WORK");
    console.error(error);
    console.error("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.error("Most common reasons in Pakistan:");
    console.error("  • App Password has spaces or was copied wrong");
    console.error("  • 2-Step Verification is not enabled on Gmail");
    console.error("  • Using personal Gmail instead of workspace/education account");
    console.error("  • Firewall / ISP blocking smtp.gmail.com port 465");
    console.error("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  } else {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(" SMTP Gmail connection SUCCESSFUL ");
    console.log(" Emails should now be sent correctly");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  }
});

// ────────────────────────────────────────────────
//           Example route — test email sending
// ────────────────────────────────────────────────
router.get('/test-email', async (req, res) => {
  try {
    const info = await transporter.sendMail({
      from: `"Voting System" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER,           // send test to yourself
      subject: 'Test Email from Voting System Backend',
      text: 'If you see this message → Nodemailer + Gmail is working!',
      html: `
        <h2>Test Email</h2>
        <p>If you received this → SMTP configuration is correct.</p>
        <p>Time: ${new Date().toLocaleString('en-PK')}</p>
      `
    });

    console.log('Test email sent → Message ID:', info.messageId);
    res.json({
      success: true,
      message: 'Test email sent',
      messageId: info.messageId
    });
  } catch (err) {
    console.error('Test email failed:', err);
    res.status(500).json({
      success: false,
      error: err.message,
      code: err.code,
      response: err.response
    });
  }
});

// You can keep / add your other routes here (signup, login, confirm-email, etc.)

module.exports = router;