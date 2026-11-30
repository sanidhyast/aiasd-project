const express = require('express');
const { getDb } = require('../db');
const {
  requireAdmin,
  hashPw,
  DEFAULT_TEACHER_PASSWORD,
} = require('../middleware/auth');
const emailService = require('../email_service');

const router = express.Router();

// Enforce admin privileges on all admin routes
router.use(requireAdmin);

/**
 * GET /api/admin/teachers
 */
router.get('/teachers', async (req, res) => {
  const { status } = req.query;
  const filter = {};
  if (status) {
    filter.status = status;
  }

  const db = getDb();
  const teachers = await db
    .collection('teachers')
    .find(filter, { projection: { _id: 0, password_hash: 0 } })
    .sort({ created_at: -1 })
    .limit(500)
    .toArray();

  return res.json(teachers);
});

/**
 * GET /api/admin/teachers/:teacher_id
 */
router.get('/teachers/:teacher_id', async (req, res) => {
  const { teacher_id } = req.params;
  const db = getDb();

  const t = await db
    .collection('teachers')
    .findOne({ id: teacher_id }, { projection: { _id: 0, password_hash: 0 } });

  if (!t) {
    return res.status(404).json({ detail: 'Teacher not found' });
  }

  return res.json(t);
});

/**
 * POST /api/admin/teachers/:teacher_id/approve
 */
router.post('/teachers/:teacher_id/approve', async (req, res) => {
  const { teacher_id } = req.params;
  const db = getDb();

  const t = await db.collection('teachers').findOne({ id: teacher_id });
  if (!t) {
    return res.status(404).json({ detail: 'Teacher not found' });
  }

  await db.collection('teachers').updateOne(
    { id: teacher_id },
    {
      $set: {
        status: 'approved',
        password_hash: hashPw(DEFAULT_TEACHER_PASSWORD),
        must_change_password: true,
        approved_at: new Date().toISOString(),
      },
    }
  );

  if (t.email) {
    await emailService.send_email(
      t.email,
      'Your account has been approved',
      emailService.teacher_approved(t.name, t.employee_id, DEFAULT_TEACHER_PASSWORD)
    );
  }

  return res.json({
    ok: true,
    employee_id: t.employee_id,
    default_password: DEFAULT_TEACHER_PASSWORD,
  });
});

/**
 * POST /api/admin/teachers/:teacher_id/reject
 */
router.post('/teachers/:teacher_id/reject', async (req, res) => {
  const { teacher_id } = req.params;
  const db = getDb();

  const t = await db.collection('teachers').findOne({ id: teacher_id });
  if (!t) {
    return res.status(404).json({ detail: 'Teacher not found' });
  }

  await db.collection('teachers').updateOne(
    { id: teacher_id },
    {
      $set: {
        status: 'rejected',
        rejected_at: new Date().toISOString(),
      },
    }
  );

  if (t.email) {
    await emailService.send_email(
      t.email,
      'Registration rejected',
      emailService.teacher_rejected(t.name, t.employee_id)
    );
  }

  return res.json({ ok: true });
});

/**
 * DELETE /api/admin/teachers/:teacher_id
 */
router.delete('/teachers/:teacher_id', async (req, res) => {
  const { teacher_id } = req.params;
  const { reason } = req.query;
  const db = getDb();

  const t = await db.collection('teachers').findOne({ id: teacher_id });
  if (!t) {
    return res.status(404).json({ detail: 'Teacher not found' });
  }

  await db.collection('teachers').deleteOne({ id: teacher_id });

  if (t.email) {
    const html = emailService.account_removed(t.name, t.employee_id, reason, 'teacher');
    await emailService.send_email(t.email, 'Account removed', html);
  }

  return res.json({ ok: true });
});

/**
 * DELETE /api/admin/students/:student_id
 */
router.delete('/students/:student_id', async (req, res) => {
  const { student_id } = req.params;
  const { reason } = req.query;
  const db = getDb();

  const s = await db.collection('students').findOne({ id: student_id });
  if (!s) {
    return res.status(404).json({ detail: 'Student not found' });
  }

  await db.collection('students').deleteOne({ id: student_id });
  // Cascade delete attendance and notifications
  await db.collection('attendance').deleteMany({ student_id: student_id });
  await db.collection('notifications').deleteMany({ student_id: student_id });

  if (s.email) {
    const html = emailService.account_removed(s.name, s.usn, reason, 'student');
    await emailService.send_email(s.email, 'Account removed', html);
  }

  return res.json({ ok: true });
});

/**
 * GET /api/admin/students
 */
router.get('/students', async (req, res) => {
  const { semester, division } = req.query;
  const filter = {};
  if (semester) filter.semester = String(semester);
  if (division) filter.division = String(division);

  const db = getDb();
  const students = await db
    .collection('students')
    .find(filter, { projection: { _id: 0, password_hash: 0, embeddings: 0 } })
    .sort({ usn: 1 })
    .limit(5000)
    .toArray();

  return res.json(students);
});

/**
 * PUT /api/admin/students/:student_id
 */
router.put('/students/:student_id', async (req, res) => {
  const { student_id } = req.params;
  const { name, email, branch, semester, division, roll_number } = req.body || {};

  const updates = {};
  if (name !== undefined) updates.name = name;
  if (email !== undefined) updates.email = String(email).toLowerCase().trim();
  if (branch !== undefined) updates.branch = branch;
  if (semester !== undefined) updates.semester = String(semester);
  if (division !== undefined) updates.division = String(division);
  if (roll_number !== undefined) updates.roll_number = roll_number;

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ detail: 'No fields to update' });
  }

  const db = getDb();
  const result = await db.collection('students').updateOne({ id: student_id }, { $set: updates });

  if (result.matchedCount === 0) {
    return res.status(404).json({ detail: 'Student not found' });
  }

  return res.json({ ok: true, updated: Object.keys(updates) });
});

/**
 * DELETE /api/admin/students/:student_id__legacy
 */
router.delete('/students/:student_id__legacy', async (req, res) => {
  return res.json({ ok: true });
});

module.exports = router;
