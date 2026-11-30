const sgMail = require('@sendgrid/mail');
const nodemailer = require('nodemailer');

function initSendGrid() {
  const apiKey = process.env.SENDGRID_API_KEY;
  if (apiKey) {
    sgMail.setApiKey(apiKey);
    return true;
  }
  return false;
}

function getFromAddress() {
  const email = process.env.SENDGRID_FROM_EMAIL || 'no-reply@example.com';
  const name = process.env.SENDGRID_FROM_NAME || 'Attendance System';
  return { email, name };
}

async function send_email(toEmail, subject, html) {
  const hasSendGrid = initSendGrid();

  // 1. Try SendGrid first
  if (hasSendGrid) {
    try {
      const from = getFromAddress();
      const msg = {
        to: toEmail,
        from: {
          email: from.email,
          name: from.name,
        },
        subject: subject,
        html: html,
      };
      const [res] = await sgMail.send(msg);
      console.log(`[Email] SendGrid email sent to=${toEmail} status=${res.statusCode}`);
      if (res.statusCode >= 200 && res.statusCode < 300) {
        return true;
      }
      console.warn('[Email] SendGrid non-2xx status, trying SMTP fallback');
    } catch (err) {
      console.warn(`[Email] SendGrid error: ${err.message}, falling back to SMTP`);
    }
  }

  // 2. SMTP fallback
  try {
    const host = process.env.EMAIL_HOST;
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASS;
    const port = parseInt(process.env.EMAIL_PORT || '587', 10);

    if (!host || !user) {
      console.warn('[Email] No SMTP credentials configured. Email simulated.');
      return true;
    }

    const transporter = nodemailer.createTransport({
      host: host,
      port: port,
      secure: port === 465,
      auth: {
        user: user,
        pass: pass,
      },
    });

    const info = await transporter.sendMail({
      from: `"${process.env.SENDGRID_FROM_NAME || 'Attendance System'}" <${user}>`,
      to: toEmail,
      subject: subject,
      html: html,
    });

    console.log(`[Email] SMTP email sent to=${toEmail} messageId=${info.messageId}`);
    return true;
  } catch (err) {
    console.error(`[Email] SMTP email failed: ${err.message}`);
    return false;
  }
}

function teacher_approved(name, employeeId, defaultPassword) {
  return `
    <h2>Your account is approved</h2>
    <p>Hi ${name},</p>
    <p>Your teacher registration with Employee ID <b>${employeeId}</b> has been approved by admin.</p>
    <p><b>Default password:</b> <code>${defaultPassword}</code></p>
    <p>You'll be asked to change this password on first login.</p>
    <p>— KLE Attendance</p>
  `;
}

function teacher_rejected(name, employeeId) {
  return `
    <h2>Registration rejected</h2>
    <p>Hi ${name},</p>
    <p>Your teacher registration with Employee ID <b>${employeeId}</b> was rejected by admin.</p>
    <p>Please contact your institute administrator for details.</p>
  `;
}

function password_changed(name) {
  return `
    <h2>Password changed</h2>
    <p>Hi ${name},</p>
    <p>Your account password was just changed. If this wasn't you, contact admin immediately.</p>
  `;
}

function otp_email(name, otp) {
  return `
    <h2>Password Reset Code</h2>
    <p>Hi ${name},</p>
    <p>Use this one-time code to reset your password. It expires in 15 minutes.</p>
    <h1 style="letter-spacing:6px;font-family:monospace">${otp}</h1>
    <p>If you didn't request this, you can safely ignore this email.</p>
  `;
}

function account_removed(name, identifier, reason, role = 'teacher') {
  const idLabel = role === 'teacher' ? 'Employee ID' : 'USN';
  return `
    <h2>Your ${role} account has been removed</h2>
    <p>Hi ${name || 'there'},</p>
    <p>Your account with ${idLabel} <b>${identifier}</b> was removed by admin.</p>
    <p><b>Reason:</b> ${reason || 'Not specified'}</p>
  `;
}

module.exports = {
  send_email,
  sendEmail: send_email,
  teacher_approved,
  teacherApproved: teacher_approved,
  teacher_rejected,
  teacherRejected: teacher_rejected,
  password_changed,
  passwordChanged: password_changed,
  otp_email,
  otpEmail: otp_email,
  account_removed,
  accountRemoved: account_removed,
};
