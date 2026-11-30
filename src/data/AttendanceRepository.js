const { getDb } = require('./Database');

class AttendanceRepository {
  get collection() {
    return getDb().collection('attendance');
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

  async findByStudent(studentId, limit = 1000) {
    return this.collection
      .find({ student_id: studentId }, { projection: { _id: 0 } })
      .sort({ date: -1 })
      .limit(limit)
      .toArray();
  }

  async findBySession(sessionId) {
    return this.collection
      .find({ session_id: sessionId }, { projection: { _id: 0 } })
      .toArray();
  }

  async findBySessions(sessionIds) {
    return this.collection
      .find({ session_id: { $in: sessionIds } }, { projection: { _id: 0 } })
      .toArray();
  }
}

module.exports = new AttendanceRepository();
