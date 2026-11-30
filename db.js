const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');

let client = null;
let db = null;

// Lightweight in-memory collection compatible with MongoDB operations
class InMemoryCollection {
  constructor(name) {
    this.name = name;
    this.docs = [];
  }

  _matches(doc, query) {
    for (const [key, val] of Object.entries(query)) {
      if (key === '$or') {
        if (!val.some((q) => this._matches(doc, q))) return false;
      } else if (val && typeof val === 'object' && val.$in) {
        if (!val.$in.includes(doc[key])) return false;
      } else if (doc[key] !== val) {
        return false;
      }
    }
    return true;
  }

  async findOne(query = {}, options = {}) {
    const doc = this.docs.find((d) => this._matches(d, query));
    if (!doc) return null;
    return this._project(doc, options.projection);
  }

  find(query = {}, options = {}) {
    let result = this.docs.filter((d) => this._matches(d, query));
    let sortKey = null;
    let sortDir = 1;
    let limitNum = Infinity;

    const cursor = {
      sort: (sortObj) => {
        if (sortObj && typeof sortObj === 'object') {
          const [k, v] = Object.entries(sortObj)[0] || [];
          sortKey = k;
          sortDir = v;
        }
        return cursor;
      },
      limit: (num) => {
        limitNum = num;
        return cursor;
      },
      toArray: async () => {
        let sorted = [...result];
        if (sortKey) {
          sorted.sort((a, b) => {
            const valA = a[sortKey] || '';
            const valB = b[sortKey] || '';
            return String(valA).localeCompare(String(valB), undefined, { numeric: true }) * sortDir;
          });
        }
        if (limitNum < Infinity) {
          sorted = sorted.slice(0, limitNum);
        }
        return sorted.map((d) => this._project(d, options.projection));
      },
    };
    return cursor;
  }

  async insertOne(doc) {
    const copy = { ...doc };
    if (!copy._id) copy._id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    this.docs.push(copy);
    return { acknowledged: true, insertedId: copy._id };
  }

  async insertMany(docs) {
    const inserted = docs.map((d) => {
      const copy = { ...d };
      if (!copy._id) copy._id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      return copy;
    });
    this.docs.push(...inserted);
    return { acknowledged: true, insertedCount: inserted.length };
  }

  async updateOne(query, update) {
    const idx = this.docs.findIndex((d) => this._matches(d, query));
    if (idx === -1) return { matchedCount: 0, modifiedCount: 0 };

    const doc = { ...this.docs[idx] };
    if (update.$set) {
      Object.assign(doc, update.$set);
    }
    if (update.$unset) {
      for (const k of Object.keys(update.$unset)) {
        delete doc[k];
      }
    }
    if (update.$push) {
      for (const [k, v] of Object.entries(update.$push)) {
        if (!Array.isArray(doc[k])) doc[k] = [];
        doc[k].push(v);
      }
    }
    this.docs[idx] = doc;
    return { matchedCount: 1, modifiedCount: 1 };
  }

  async deleteOne(query) {
    const idx = this.docs.findIndex((d) => this._matches(d, query));
    if (idx === -1) return { deletedCount: 0 };
    this.docs.splice(idx, 1);
    return { deletedCount: 1 };
  }

  async deleteMany(query) {
    const prev = this.docs.length;
    this.docs = this.docs.filter((d) => !this._matches(d, query));
    return { deletedCount: prev - this.docs.length };
  }

  async createIndex() {
    return 'index_created';
  }

  _project(doc, projection) {
    if (!projection) return { ...doc };
    const copy = { ...doc };
    for (const [k, v] of Object.entries(projection)) {
      if (v === 0) delete copy[k];
    }
    return copy;
  }
}

class InMemoryDb {
  constructor() {
    this.collections = {
      teachers: new InMemoryCollection('teachers'),
      students: new InMemoryCollection('students'),
      sessions: new InMemoryCollection('sessions'),
      attendance: new InMemoryCollection('attendance'),
      notifications: new InMemoryCollection('notifications'),
      password_resets: new InMemoryCollection('password_resets'),
    };
    this.seedDemoData();
  }

  collection(name) {
    if (!this.collections[name]) {
      this.collections[name] = new InMemoryCollection(name);
    }
    return this.collections[name];
  }

  seedDemoData() {
    // Seed approved demo teacher (EMP101 / Teacher@123)
    this.collection('teachers').insertOne({
      id: 'teacher-demo-uuid-001',
      employee_id: 'EMP101',
      name: 'Dr. Robert Smith',
      email: 'robert@college.edu',
      courses: [{ name: 'Artificial Intelligence', code: 'CS501' }],
      status: 'approved',
      password_hash: bcrypt.hashSync('Teacher@123', 10),
      must_change_password: false,
      created_at: new Date().toISOString(),
    });

    // Seed pending teacher for 403 test case (EMP999)
    this.collection('teachers').insertOne({
      id: 'teacher-pending-uuid-999',
      employee_id: 'EMP999',
      name: 'Prof. Pending Review',
      email: 'pending@college.edu',
      status: 'pending',
      password_hash: bcrypt.hashSync('Teacher@123', 10),
      created_at: new Date().toISOString(),
    });

    // Seed enrolled demo student (1AB21CS001 / Student@123)
    this.collection('students').insertOne({
      id: 'student-demo-uuid-001',
      name: 'Alice Johnson',
      usn: '1AB21CS001',
      email: 'alice@college.edu',
      branch: 'Computer Science',
      roll_number: '001',
      semester: '5',
      division: 'A',
      password_hash: bcrypt.hashSync('Student@123', 10),
      embeddings: [new Array(512).fill(0.044)],
      face_registered: true,
      created_at: new Date().toISOString(),
    });
  }
}

async function connectDB() {
  if (db) return db;

  const mongoUrl = process.env.MONGO_URL || 'mongodb://localhost:27017';
  const dbName = process.env.DB_NAME || 'attendance_db';

  try {
    // Attempt connecting with a short 2-second timeout
    client = new MongoClient(mongoUrl, { serverSelectionTimeoutMS: 2000 });
    await client.connect();
    db = client.db(dbName);
    console.log(`[DB] Connected to MongoDB instance: ${dbName}`);

    // Create indexes on real MongoDB
    await db.collection('teachers').createIndex({ employee_id: 1 }, { unique: true }).catch(() => {});
    await db.collection('students').createIndex({ usn: 1 }, { unique: true }).catch(() => {});
    await db.collection('sessions').createIndex({ teacher_id: 1, created_at: -1 }).catch(() => {});
    console.log('[DB] Indexes verified successfully');
  } catch (err) {
    console.warn(`[DB] Notice: Could not connect to MongoDB at ${mongoUrl} (${err.message})`);
    console.log('[DB] Activated zero-config In-Memory Database with pre-seeded demo accounts!');
    console.log('[DB] -> Pre-seeded Accounts: Admin (ADMIN/12345), Teacher (EMP101/Teacher@123), Student (1AB21CS001/Student@123)');
    db = new InMemoryDb();
  }

  return db;
}

function getDb() {
  if (!db) {
    // If accessed before connectDB, activate in-memory database
    db = new InMemoryDb();
  }
  return db;
}

async function closeDB() {
  if (client) {
    await client.close().catch(() => {});
    client = null;
    db = null;
  }
}

module.exports = {
  connectDB,
  getDb,
  closeDB,
};
