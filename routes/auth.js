const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db');
const {
  ADMIN_ID,
  ADMIN_PASSWORD,
  hashPw,
  verifyPw,
  makeToken,
  authMiddleware,
} = require('../middleware/auth');
const emailService = require('../email_service');

const router = express.Router();

/**
 * POST /api/auth/login
 * Unified Login for Student (USN), Teacher (Employee ID), and Admin (ADMIN).
 */
router.post('/login', async (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) {
    return res.status(401).json({ detail: 'Invalid credentials' });
  }

  const ident = identifier.trim();

  // 1. Admin Login
  if (ident === ADMIN_ID && password === ADMIN_PASSWORD) {
    return res.json({
      token: makeToken(ADMIN_ID, 'admin'),
      user: { id: ADMIN_ID, name: 'Admin', role: 'admin' },
    });
  }

  const identUpper = ident.toUpperCase();
  const db = getDb();

  // 2. Teacher Login by Employee ID
  const t = await db.collection('teachers').findOne({ employee_id: identUpper });
  if (t) {
    if (t.status !== 'approved') {
      return res.status(403).json({
        detail: `Account ${t.status || 'pending'} — contact admin`,
      });
    }
    if (!t.password_hash || !verifyPw(password, t.password_hash)) {
      return res.status(401).json({ detail: 'Invalid credentials' });
    }
    return res.json({
      token: makeToken(t.id, 'teacher'),
      user: {
        id: t.id,
        name: t.name,
        employee_id: t.employee_id,
        email: t.email || '',
        courses: t.courses || [],
        must_change_password: Boolean(t.must_change_password),
        role: 'teacher',
      },
    });
  }

  // 3. Student Login by USN
  const s = await db.collection('students').findOne({ usn: identUpper });
  if (s && verifyPw(password, s.password_hash || '')) {
    return res.json({
      token: makeToken(s.id, 'student'),
      user: {
        id: s.id,
        name: s.name,
        usn: s.usn,
        email: s.email || '',
        roll_number: s.roll_number,
        semester: s.semester,
        division: s.division,
        branch: s.branch || '',
        face_registered: Boolean(s.face_registered),
        role: 'student',
      },
    });
  }

  return res.status(401).json({ detail: 'Invalid credentials' });
});

/**
 * Legacy / compatibility endpoint: POST /api/auth/login-teacher
 */
router.post('/login-teacher', async (req, res) => {
  const { email, employee_id, password } = req.body || {};
  const query = {};
  if (employee_id) query.employee_id = employee_id.trim().toUpperCase();
  else if (email) query.email = email.trim().toLowerCase();
  else return res.status(401).json({ detail: 'Invalid credentials' });

  const db = getDb();
  const t = await db.collection('teachers').findOne(query);
  if (!t || !verifyPw(password, t.password_hash || '')) {
    return res.status(401).json({ detail: 'Invalid credentials' });
  }

  return res.json({
    token: makeToken(t.id, 'teacher'),
    user: {
      id: t.id,
      name: t.name,
      employee_id: t.employee_id,
      email: t.email || '',
      courses: t.courses || [],
      role: 'teacher',
      subject: t.subject || (t.courses && t.courses[0] && t.courses[0].name) || '',
    },
  });
});

/**
 * Legacy / compatibility endpoint: POST /api/auth/login-student
 */
router.post('/login-student', async (req, res) => {
  const { usn, password } = req.body || {};
  if (!usn || !password) {
    return res.status(401).json({ detail: 'Invalid credentials' });
  }

  const db = getDb();
  const s = await db.collection('students').findOne({ usn: usn.trim().toUpperCase() });
  if (!s || !verifyPw(password, s.password_hash || '')) {
    return res.status(401).json({ detail: 'Invalid credentials' });
  }

  return res.json({
    token: makeToken(s.id, 'student'),
    user: {
      id: s.id,
      name: s.name,
      usn: s.usn,
      email: s.email || '',
      roll_number: s.roll_number,
      semester: s.semester,
      division: s.division,
      branch: s.branch || '',
      face_registered: Boolean(s.face_registered),
      role: 'student',
    },
  });
});

/**
 * POST /api/auth/register-student
 */
router.post('/register-student', async (req, res) => {
  const { name, usn, email, branch, roll_number, semester, division, password } = req.body || {};

  if (!usn || !password || !name) {
    return res.status(400).json({ detail: 'Missing required student registration fields' });
  }

  const usnUpper = usn.toUpperCase().trim();
  const db = getDb();

  const existing = await db.collection('students').findOne({ usn: usnUpper });
  if (existing) {
    return res.status(400).json({ detail: 'USN already registered' });
  }

  const sid = uuidv4();
  const studentDoc = {
    id: sid,
    name: name,
    usn: usnUpper,
    email: (email || '').toLowerCase().trim(),
    branch: branch || '',
    roll_number: roll_number || '',
    semester: String(semester || ''),
    division: String(division || ''),
    password_hash: hashPw(password),
    embeddings: [],
    face_registered: false,
    created_at: new Date().toISOString(),
  };

  await db.collection('students').insertOne(studentDoc);

  return res.json({
    token: makeToken(sid, 'student'),
    user: {
      id: sid,
      name: name,
      usn: usnUpper,
      email: studentDoc.email,
      branch: studentDoc.branch,
      roll_number: studentDoc.roll_number,
      semester: studentDoc.semester,
      division: studentDoc.division,
      face_registered: false,
      role: 'student',
    },
  });
});

/**
 * POST /api/auth/register-teacher-request
 * Submit teacher registration request with courses and ID photo for Admin review.
 */
router.post('/register-teacher-request', async (req, res) => {
  const { employee_id, name, email, courses, id_photo_base64 } = req.body || {};

  if (!employee_id || !name || !email) {
    return res.status(400).json({ detail: 'Missing required teacher registration fields' });
  }

  const empId = employee_id.toUpperCase().trim();
  const db = getDb();

  const existing = await db.collection('teachers').findOne({ employee_id: empId });
  if (existing) {
    return res.status(400).json({ detail: 'Employee ID already registered or pending' });
  }

  const tid = uuidv4();
  const courseList = Array.isArray(courses)
    ? courses
        .filter((c) => c && c.name && c.name.trim())
        .map((c) => ({
          name: c.name.trim(),
          code: (c.code || '').trim().toUpperCase(),
        }))
    : [];

  const teacherDoc = {
    id: tid,
    employee_id: empId,
    name: name,
    email: email.toLowerCase().trim(),
    courses: courseList,
    id_photo_base64: id_photo_base64 || '',
    status: 'pending',
    password_hash: null,
    created_at: new Date().toISOString(),
  };

  await db.collection('teachers').insertOne(teacherDoc);

  return res.json({ ok: true, message: 'Registration submitted. Pending admin approval.' });
});

/**
 * Legacy / direct endpoint: POST /api/auth/register-teacher
 */
router.post('/register-teacher', async (req, res) => {
  const { name, email, password, subject } = req.body || {};
  if (!email || !password || !name) {
    return res.status(400).json({ detail: 'Missing required fields' });
  }

  const emailLower = email.toLowerCase().trim();
  const db = getDb();

  const existing = await db.collection('teachers').findOne({ email: emailLower });
  if (existing) {
    return res.status(400).json({ detail: 'Email already registered' });
  }

  const tid = uuidv4();
  const teacherDoc = {
    id: tid,
    employee_id: `EMP_${Math.floor(1000 + Math.random() * 9000)}`,
    name: name,
    email: emailLower,
    subject: subject || '',
    courses: subject ? [{ name: subject, code: '' }] : [],
    status: 'approved',
    password_hash: hashPw(password),
    must_change_password: false,
    created_at: new Date().toISOString(),
  };

  await db.collection('teachers').insertOne(teacherDoc);

  return res.json({
    token: makeToken(tid, 'teacher'),
    user: {
      id: tid,
      name: teacherDoc.name,
      email: teacherDoc.email,
      role: 'teacher',
      subject: teacherDoc.subject,
    },
  });
});

/**
 * GET /api/auth/me
 */
router.get('/me', authMiddleware, async (req, res) => {
  const user = { ...req.user };
  delete user.embeddings;
  delete user.password_hash;
  delete user.id_photo_base64;
  return res.json(user);
});

/**
 * POST /api/auth/change-password
 */
router.post('/change-password', authMiddleware, async (req, res) => {
  const { current_password, new_password } = req.body || {};
  const role = req.user.role;

  if (role === 'admin') {
    return res.status(403).json({ detail: 'Admin password is fixed' });
  }

  if (!new_password || new_password.length < 6) {
    return res.status(400).json({ detail: 'New password must be 6+ characters' });
  }

  const db = getDb();
  const coll = role === 'teacher' ? db.collection('teachers') : db.collection('students');
  const rec = await coll.findOne({ id: req.user.id });

  if (!rec) {
    return res.status(401).json({ detail: 'User not found' });
  }

  const isFirst = Boolean(rec.must_change_password);
  if (!isFirst && !verifyPw(current_password || '', rec.password_hash || '')) {
    return res.status(401).json({ detail: 'Current password is incorrect' });
  }

  await coll.updateOne(
    { id: req.user.id },
    {
      $set: {
        password_hash: hashPw(new_password),
        must_change_password: false,
        updated_at: new Date().toISOString(),
      },
    }
  );

  if (rec.email) {
    await emailService.send_email(
      rec.email,
      'Password changed',
      emailService.password_changed(rec.name || 'there')
    );
  }

  return res.json({ ok: true });
});

/**
 * POST /api/auth/forgot-password
 * Generates 6-digit OTP (15-min validity) and emails it to the user.
 */
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body || {};
  if (!email) {
    return res.status(400).json({ detail: 'Email is required' });
  }

  const emailLower = email.toLowerCase().trim();
  const db = getDb();

  const teacher = await db.collection('teachers').findOne({ email: emailLower });
  const student = teacher ? null : await db.collection('students').findOne({ email: emailLower });
  const target = teacher || student;

  // Always return 200 so as not to reveal existing accounts
  if (target) {
    const role = teacher ? 'teacher' : 'student';
    const otp = String(Math.floor(100000 + Math.random() * 900000));

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    await db.collection('password_resets').insertOne({
      email: emailLower,
      role: role,
      user_id: target.id,
      otp: otp,
      used: false,
      expires_at: expiresAt,
      created_at: new Date().toISOString(),
    });

    await emailService.send_email(
      emailLower,
      'Your password reset code',
      emailService.otp_email(target.name || 'there', otp)
    );
  }

  return res.json({ ok: true, message: 'If the email exists, a code has been sent.' });
});

/**
 * POST /api/auth/reset-password
 * Verifies OTP and updates user's password.
 */
router.post('/reset-password', async (req, res) => {
  const { email, otp, new_password } = req.body || {};

  if (!email || !otp || !new_password) {
    return res.status(400).json({ detail: 'Missing required reset fields' });
  }

  if (new_password.length < 6) {
    return res.status(400).json({ detail: 'Password must be 6+ characters' });
  }

  const emailLower = email.toLowerCase().trim();
  const db = getDb();

  const entry = await db.collection('password_resets').findOne(
    { email: emailLower, otp: String(otp).trim(), used: false },
    { sort: { created_at: -1 } }
  );

  if (!entry) {
    return res.status(400).json({ detail: 'Invalid or expired code' });
  }

  if (new Date(entry.expires_at) < new Date()) {
    return res.status(400).json({ detail: 'Code expired' });
  }

  const coll = entry.role === 'teacher' ? db.collection('teachers') : db.collection('students');

  await coll.updateOne(
    { id: entry.user_id },
    {
      $set: {
        password_hash: hashPw(new_password),
        must_change_password: false,
        updated_at: new Date().toISOString(),
      },
    }
  );

  await db.collection('password_resets').updateOne(
    { _id: entry._id },
    { $set: { used: true } }
  );

  const rec = await coll.findOne({ id: entry.user_id }, { projection: { name: 1 } });
  if (rec && rec.name) {
    await emailService.send_email(
      emailLower,
      'Password reset successfully',
      emailService.password_changed(rec.name)
    );
  }

  return res.json({ ok: true });
});

module.exports = router;
