const { getDb } = require('./Database');

class TeacherRepository {
  get collection() {
    return getDb().collection('teachers');
  }

  async findByEmployeeId(empId) {
    if (!empId) return null;
    return this.collection.findOne({ employee_id: empId.toUpperCase().trim() });
  }

  async findByEmail(email) {
    if (!email) return null;
    return this.collection.findOne({ email: email.toLowerCase().trim() });
  }

  async findById(id, projection = {}) {
    return this.collection.findOne({ id }, { projection });
  }

  async create(teacherData) {
    await this.collection.insertOne(teacherData);
    return teacherData;
  }

  async list(filter = {}) {
    return this.collection
      .find(filter, { projection: { _id: 0, password_hash: 0 } })
      .sort({ created_at: -1 })
      .limit(500)
      .toArray();
  }

  async update(id, updates) {
    return this.collection.updateOne({ id }, { $set: updates });
  }

  async delete(id) {
    return this.collection.deleteOne({ id });
  }
}

module.exports = new TeacherRepository();
