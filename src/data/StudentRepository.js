const { getDb } = require('./Database');

class StudentRepository {
  get collection() {
    return getDb().collection('students');
  }

  async findByUsn(usn) {
    if (!usn) return null;
    return this.collection.findOne({ usn: usn.toUpperCase().trim() });
  }

  async findByEmail(email) {
    if (!email) return null;
    return this.collection.findOne({ email: email.toLowerCase().trim() });
  }

  async findById(id, projection = {}) {
    return this.collection.findOne({ id }, { projection });
  }

  async create(studentData) {
    await this.collection.insertOne(studentData);
    return studentData;
  }

  async addEmbedding(studentId, embedding) {
    return this.collection.updateOne(
      { id: studentId },
      {
        $push: { embeddings: embedding },
        $set: {
          face_registered: true,
          updated_at: new Date().toISOString(),
        },
      }
    );
  }

  async findByClass(semester, division, onlyFaceRegistered = false) {
    const query = {
      semester: String(semester),
      division: String(division),
    };
    if (onlyFaceRegistered) {
      query.face_registered = true;
    }
    return this.collection
      .find(query, { projection: { _id: 0, password_hash: 0 } })
      .sort({ roll_number: 1 })
      .toArray();
  }

  async list(filter = {}) {
    return this.collection
      .find(filter, { projection: { _id: 0, password_hash: 0, embeddings: 0 } })
      .sort({ usn: 1 })
      .limit(5000)
      .toArray();
  }

  async update(id, updates) {
    return this.collection.updateOne({ id }, { $set: updates });
  }

  async delete(id) {
    return this.collection.deleteOne({ id });
  }
}

module.exports = new StudentRepository();
