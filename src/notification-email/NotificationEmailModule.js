const { emailService, otpService } = require('./EmailService');
const { wsManager } = require('../../ws_manager');
const { notificationRepository } = require('../data/NotificationRepository');

class NotificationEmailModule {
  constructor() {
    this.emailService = emailService;
    this.otpService = otpService;
    this.wsManager = wsManager;
    this.notificationRepo = notificationRepository;
  }

  async getStudentNotifications(studentId) {
    return this.notificationRepo.findByStudent(studentId);
  }

  async markNotificationRead(noteId, studentId) {
    const res = await this.notificationRepo.markAsRead(noteId, studentId);
    if (res.matchedCount === 0) {
      const err = new Error('Notification not found');
      err.status = 404;
      throw err;
    }
    return { ok: true };
  }
}

module.exports = new NotificationEmailModule();
