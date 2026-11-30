const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { getDb } = require('../db');

const JWT_ALGO = 'HS256';
const JWT_SECRET = process.env.JWT_SECRET || 'change-me-please-32-chars-minimum-xxx';

const ADMIN_ID = 'ADMIN';
const ADMIN_PASSWORD = '12345';
const DEFAULT_TEACHER_PASSWORD = 'Teacher@123';

function hashPw(pw) {
  return bcrypt.hashSync(pw, 10);
}

function verifyPw(pw, hashed) {
  try {
    return bcrypt.compareSync(pw, hashed || '');
  } catch (err) {
    return false;
  }
}

function makeToken(userId, role) {
  return jwt.sign(
    {
      sub: userId,
      role: role,
    },
    JWT_SECRET,
    {
      algorithm: JWT_ALGO,
      expiresIn: '7d',
    }
  );
}

function decodeToken(token) {
  return jwt.verify(token, JWT_SECRET, { algorithms: [JWT_ALGO] });
}

async function getCurrentUser(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    const err = new Error('Not authenticated');
    err.status = 401;
    throw err;
  }

  const token = authHeader.substring(7).trim();
  let payload;
  try {
    payload = decodeToken(token);
  } catch (e) {
    const err = new Error(e.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token');
    err.status = 401;
    throw err;
  }

  const role = payload.role;
  if (role === 'admin') {
    return { id: ADMIN_ID, name: 'Admin', role: 'admin' };
  }

  const userId = payload.sub;
  const db = getDb();
  const coll = role === 'teacher' ? db.collection('teachers') : db.collection('students');
  const user = await coll.findOne(
    { id: userId },
    { projection: { _id: 0, password_hash: 0, id_photo_base64: 0 } }
  );

  if (!user) {
    const err = new Error('User not found');
    err.status = 401;
    throw err;
  }

  user.role = role;
  return user;
}

// Middleware: Authenticate any logged-in user
async function authMiddleware(req, res, next) {
  try {
    req.user = await getCurrentUser(req);
    next();
  } catch (err) {
    return res.status(err.status || 401).json({ detail: err.message });
  }
}

// Middleware: Require Teacher
async function requireTeacher(req, res, next) {
  try {
    req.user = await getCurrentUser(req);
    if (req.user.role !== 'teacher') {
      return res.status(403).json({ detail: 'Teacher access required' });
    }
    next();
  } catch (err) {
    return res.status(err.status || 401).json({ detail: err.message });
  }
}

// Middleware: Require Student
async function requireStudent(req, res, next) {
  try {
    req.user = await getCurrentUser(req);
    if (req.user.role !== 'student') {
      return res.status(403).json({ detail: 'Student access required' });
    }
    next();
  } catch (err) {
    return res.status(err.status || 401).json({ detail: err.message });
  }
}

// Middleware: Require Admin
async function requireAdmin(req, res, next) {
  try {
    req.user = await getCurrentUser(req);
    if (req.user.role !== 'admin') {
      return res.status(403).json({ detail: 'Admin access required' });
    }
    next();
  } catch (err) {
    return res.status(err.status || 401).json({ detail: err.message });
  }
}

module.exports = {
  ADMIN_ID,
  ADMIN_PASSWORD,
  DEFAULT_TEACHER_PASSWORD,
  hashPw,
  hash_pw: hashPw,
  verifyPw,
  verify_pw: verifyPw,
  makeToken,
  make_token: makeToken,
  decodeToken,
  decode_token: decodeToken,
  getCurrentUser,
  authMiddleware,
  requireTeacher,
  require_teacher: requireTeacher,
  requireStudent,
  require_student: requireStudent,
  requireAdmin,
  require_admin: requireAdmin,
};
