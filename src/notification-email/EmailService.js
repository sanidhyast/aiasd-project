const emailLegacy = require('../../email_service');
const { passwordResetRepository } = require('../data/NotificationRepository');
const teacherRepo = require('../data/TeacherRepository');
const studentRepo = require('../data/StudentRepository');
const { hashPw } = require('../../middleware/auth');

class EmailService {
  async sendEmail(toEmail, subject, html) {
    return emailLegacy.send_email(toEmail, subject, html);
  }

  getTemplates() {
    return emailLegacy;
  }
}

class OtpService {
  async requestPasswordReset(email) {
    if (!email) {
      const err = new Error('Email is required');
      err.status = 400;
      throw err;
    }

    const emailLower = email.toLowerCase().trim();
    const teacher = await teacherRepo.findByEmail(emailLower);
    const student = teacher ? null : await studentRepo.findByEmail(emailLower);
    const target = teacher || student;

    if (target) {
      const role = teacher ? 'teacher' : 'student';
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

      await passwordResetRepository.create({
        email: emailLower,
        role,
        user_id: target.id,
        otp,
        used: false,
        expires_at: expiresAt,
        created_at: new Date().toISOString(),
      });

      await emailLegacy.send_email(
        emailLower,
        'Your password reset code',
        emailLegacy.otp_email(target.name || 'there', otp)
      );
    }

    return { ok: true, message: 'If the email exists, a code has been sent.' };
  }

  async confirmPasswordReset(email, otp, newPassword) {
    if (!email || !otp || !newPassword) {
      const err = new Error('Missing required reset fields');
      err.status = 400;
      throw err;
    }

    if (newPassword.length < 6) {
      const err = new Error('Password must be 6+ characters');
      err.status = 400;
      throw err;
    }

    const emailLower = email.toLowerCase().trim();
    const entry = await passwordResetRepository.findLatestValid(emailLower, otp);

    if (!entry) {
      const err = new Error('Invalid or expired code');
      err.status = 400;
      throw err;
    }

    if (new Date(entry.expires_at) < new Date()) {
      const err = new Error('Code expired');
      err.status = 400;
      throw err;
    }

    const updates = {
      password_hash: hashPw(newPassword),
      must_change_password: false,
      updated_at: new Date().toISOString(),
    };

    if (entry.role === 'teacher') {
      await teacherRepo.update(entry.user_id, updates);
    } else {
      await studentRepo.update(entry.user_id, updates);
    }

    await passwordResetRepository.markUsed(entry._id);

    const user = entry.role === 'teacher'
      ? await teacherRepo.findById(entry.user_id)
      : await studentRepo.findById(entry.user_id);

    if (user && user.name) {
      await emailLegacy.send_email(
        emailLower,
        'Password reset successfully',
        emailLegacy.password_changed(user.name)
      );
    }

    return { ok: true };
  }
}

module.exports = {
  emailService: new EmailService(),
  otpService: new OtpService(),
};
