const { getDb } = require('./Database');

class SessionRepository {
  get collection() {
    return getDb().collection('sessions');
  }

  async create(sessionDoc) {
    await this.collection.insertOne(sessionDoc);
    const copy = { ...sessionDoc };
    delete copy._id;
    return copy;
  }

  async findByIdAndTeacher(id, teacherId, projection = { _id: 0 }) {
    return this.collection.findOne({ id, teacher_id: teacherId }, { projection });
  }

  async listByTeacher(teacherId) {
    return this.collection
      .find({ teacher_id: teacherId }, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .limit(500)
      .toArray();
  }

  async findManyByIdsAndTeacher(ids, teacherId) {
    return this.collection
      .find({ id: { $in: ids }, teacher_id: teacherId }, { projection: { _id: 0 } })
      .toArray();
  }

  async update(id, updates, unsets = {}) {
    const op = { $set: updates };
    if (Object.keys(unsets).length > 0) {
      op.$unset = unsets;
    }
    return this.collection.updateOne({ id }, op);
  }
}

module.exports = new SessionRepository();
