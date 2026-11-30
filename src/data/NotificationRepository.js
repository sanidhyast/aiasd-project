const { getDb } = require('./Database');

class NotificationRepository {
  get collection() {
    return getDb().collection('notifications');
  }

  async insertMany(records) {
    if (!records || records.length === 0) return [];
    await this.collection.insertMany(records);
    return records;
  }

  async deleteBySession(sessionId) {
    return this.collection.deleteMany({ session_id: sessionId });
  }

  async deleteByStudent(studentId) {
    return this.collection.deleteMany({ student_id: studentId });
  }

  async findByStudent(studentId, limit = 500) {
    return this.collection
      .find({ student_id: studentId }, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .limit(limit)
      .toArray();
  }

  async markAsRead(id, studentId) {
    return this.collection.updateOne(
      { id, student_id: studentId },
      { $set: { read: true } }
    );
  }
}

class PasswordResetRepository {
  get collection() {
    return getDb().collection('password_resets');
  }

  async create(resetDoc) {
    return this.collection.insertOne(resetDoc);
  }

  async findLatestValid(email, otp) {
    return this.collection.findOne(
      { email: email.toLowerCase().trim(), otp: String(otp).trim(), used: false },
      { sort: { created_at: -1 } }
    );
  }

  async markUsed(id) {
    return this.collection.updateOne({ _id: id }, { $set: { used: true } });
  }
}

module.exports = {
  notificationRepository: new NotificationRepository(),
  passwordResetRepository: new PasswordResetRepository(),
};
