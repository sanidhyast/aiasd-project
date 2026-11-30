const express = require('express');
const { getDb } = require('../db');
const { requireStudent } = require('../middleware/auth');
const faceService = require('../face_service');

const router = express.Router();

/**
 * POST /api/upload-face
 * Upload student facial photo, extract embedding, and associate with student account.
 */
router.post('/upload-face', requireStudent, async (req, res) => {
  const { image_base64 } = req.body || {};
  if (!image_base64) {
    return res.status(400).json({ detail: 'No image provided' });
  }

  let emb;
  try {
    emb = await faceService.extract_single_embedding(image_base64);
  } catch (err) {
    return res.status(400).json({ detail: `Invalid image: ${err.message}` });
  }

  if (!emb) {
    return res.status(400).json({ detail: 'No face detected. Please retake with good lighting.' });
  }

  const db = getDb();
  await db.collection('students').updateOne(
    { id: req.user.id },
    {
      $push: { embeddings: emb },
      $set: {
        face_registered: true,
        updated_at: new Date().toISOString(),
      },
    }
  );

  const updatedStudent = await db.collection('students').findOne(
    { id: req.user.id },
    { projection: { _id: 0, embeddings: 1 } }
  );

  const count = (updatedStudent && updatedStudent.embeddings) ? updatedStudent.embeddings.length : 1;
  return res.json({ ok: true, embeddings_count: count });
});

/**
 * GET /api/students/me
 */
router.get('/students/me', requireStudent, async (req, res) => {
  const user = { ...req.user };
  delete user.embeddings;
  delete user.password_hash;
  delete user.id_photo_base64;
  return res.json(user);
});

/**
 * GET /api/attendance/student
 * Attendance statistics and records for the logged-in student.
 */
router.get('/attendance/student', requireStudent, async (req, res) => {
  const db = getDb();
  const rows = await db
    .collection('attendance')
    .find({ student_id: req.user.id }, { projection: { _id: 0 } })
    .sort({ date: -1 })
    .limit(1000)
    .toArray();

  const total = rows.length;
  const present = rows.filter((r) => r.status === 'present').length;
  const absent = total - present;
  const percentage = total ? Math.round((present / total) * 1000) / 10 : 0.0;

  return res.json({
    total,
    present,
    absent,
    percentage,
    records: rows,
  });
});

/**
 * GET /api/notifications
 */
router.get('/notifications', requireStudent, async (req, res) => {
  const db = getDb();
  const notifications = await db
    .collection('notifications')
    .find({ student_id: req.user.id }, { projection: { _id: 0 } })
    .sort({ created_at: -1 })
    .limit(500)
    .toArray();

  return res.json(notifications);
});

/**
 * PUT /api/notifications/:note_id/read
 */
router.put('/notifications/:note_id/read', requireStudent, async (req, res) => {
  const { note_id } = req.params;
  const db = getDb();

  const result = await db.collection('notifications').updateOne(
    { id: note_id, student_id: req.user.id },
    { $set: { read: true } }
  );

  if (result.matchedCount === 0) {
    return res.status(404).json({ detail: 'Notification not found' });
  }

  return res.json({ ok: true });
});

module.exports = router;
