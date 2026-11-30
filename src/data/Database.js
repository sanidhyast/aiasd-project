const { connectDB, getDb, closeDB } = require('../../db');

class Database {
  async connect() {
    return connectDB();
  }

  getDb() {
    return getDb();
  }

  async close() {
    return closeDB();
  }
}

const dbInstance = new Database();

module.exports = {
  Database,
  dbInstance,
  getDb,
  connectDB,
  closeDB,
};
