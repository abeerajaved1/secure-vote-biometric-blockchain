// backend/utils/sendApprovalEmail.js
const nodemailer = require('nodemailer');
require('dotenv').config();

// Create reusable transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  tls: {
    rejectUnauthorized: false, // Helps in some restricted networks
  },
});

/**
 * Send approval or rejection email to student
 * @param {string} email - student's email
 * @param {string} status - 'approved' or 'rejected'
 * @param {string} fullName - student's full name
 */
async function sendApprovalEmail(email, status, fullName) {
  try {
    if (!email || !fullName) {
      throw new Error('Email and fullName are required');
    }

    const normalizedEmail = email.toLowerCase().trim();

    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

    let subject = '';
    let html = '';
    let text = '';

    if (status === 'approved') {
      subject = '🎉 Your BlockVote Profile Has Been Approved!';
      html = `
        <div style="font-family: Arial, Helvetica, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
          <h2 style="color: #28a745; text-align: center;">Congratulations, ${fullName}!</h2>
          
          <p style="font-size: 16px; line-height: 1.6; color: #333;">
            Your student profile has been <strong>successfully verified and approved</strong> by the election administrator.
          </p>
          
          <p style="font-size: 16px; line-height: 1.6; color: #333;">
            You can now:
          </p>
          <ul style="font-size: 16px; line-height: 1.6; color: #333; padding-left: 20px;">
            <li>Log in to the BlockVote system</li>
            <li>Register your face and hand biometrics (if not already done)</li>
            <li>Securely cast your vote in the ongoing election</li>
          </ul>

          <div style="text-align: center; margin: 30px 0;">
            <a href="${baseUrl}/login" 
               style="background: #28a745; color: white; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-size: 18px; font-weight: bold; display: inline-block;">
              Log In & Start Voting →
            </a>
          </div>

          <p style="font-size: 14px; color: #555; text-align: center; margin-top: 40px;">
            Thank you for being part of a secure and transparent voting experience!<br>
            <strong>BlockVote Team</strong> – National University of Modern Languages
          </p>

          <hr style="border: 0; border-top: 1px solid #eee; margin: 30px 0;" />

          <p style="font-size: 13px; color: #777; text-align: center;">
            Need help? Contact us at <a href="mailto:support@blockvote.edu.pk">support@blockvote.edu.pk</a>
          </p>
        </div>
      `;

      text = `Congratulations, ${fullName}!

Your student profile has been approved.

You can now log in at ${baseUrl}/login to register biometrics (if needed) and cast your vote.

Best regards,
BlockVote Team`;
    } 
    else if (status === 'rejected') {
      subject = 'BlockVote Registration Request – Update';
      html = `
        <div style="font-family: Arial, Helvetica, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
          <h2 style="color: #dc3545; text-align: center;">Registration Request Update</h2>
          
          <p style="font-size: 16px; line-height: 1.6; color: #333;">
            Dear ${fullName},
          </p>
          
          <p style="font-size: 16px; line-height: 1.6; color: #333;">
            We regret to inform you that your student profile request has been <strong>reviewed and could not be approved</strong> at this time.
          </p>

          <p style="font-size: 16px; line-height: 1.6; color: #333; background: #fff5f5; padding: 12px; border-left: 4px solid #dc3545;">
            Possible reasons may include incorrect details or verification issues.
          </p>

          <p style="font-size: 16px; line-height: 1.6; color: #333;">
            If you believe this was an error, please contact the election administration team or submit a new request with updated/corrected information.
          </p>

          <div style="text-align: center; margin: 30px 0;">
            <a href="${baseUrl}/student-request" 
               style="background: #dc3545; color: white; padding: 12px 28px; text-decoration: none; border-radius: 6px; font-size: 16px; display: inline-block;">
              Submit New Request
            </a>
          </div>

          <p style="font-size: 14px; color: #555; text-align: center; margin-top: 40px;">
            Thank you for your understanding.<br>
            <strong>BlockVote Team</strong> – National University of Modern Languages
          </p>

          <hr style="border: 0; border-top: 1px solid #eee; margin: 30px 0;" />

          <p style="font-size: 13px; color: #777; text-align: center;">
            Questions? Reach out to <a href="mailto:support@blockvote.edu.pk">support@blockvote.edu.pk</a>
          </p>
        </div>
      `;

      text = `Dear ${fullName},

We regret to inform you that your student profile request has been rejected.

Please review your details and submit a new request if appropriate, or contact the admin for clarification.

Best regards,
BlockVote Team`;
    } 
    else {
      throw new Error('Invalid status provided');
    }

    const mailOptions = {
      from: `"BlockVote – Secure Voting" <${process.env.EMAIL_USER}>`,
      to: normalizedEmail,
      subject,
      html,
      text, // plain-text version for better deliverability
    };

    const info = await transporter.sendMail(mailOptions);

    console.log(`Email sent to ${normalizedEmail} - Status: ${status} | Message ID: ${info.messageId}`);
  } catch (error) {
    console.error('Email sending failed:', error.message);
    // Do NOT throw — silent failure is better for non-critical emails
  }
}

module.exports = { sendApprovalEmail };