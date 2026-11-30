const express = require('express');
const { getDb } = require('../db');
const { requireTeacher } = require('../middleware/auth');

const router = express.Router();

/**
 * GET /api/teachers/me
 */
router.get('/me', requireTeacher, async (req, res) => {
  const user = { ...req.user };
  delete user.embeddings;
  delete user.password_hash;
  delete user.id_photo_base64;
  return res.json(user);
});

/**
 * PUT /api/teachers/me/courses
 */
router.put('/me/courses', requireTeacher, async (req, res) => {
  const { courses } = req.body || {};
  const courseList = Array.isArray(courses)
    ? courses
        .filter((c) => c && c.name && c.name.trim())
        .map((c) => ({
          name: c.name.trim(),
          code: (c.code || '').trim().toUpperCase(),
        }))
    : [];

  const db = getDb();
  await db.collection('teachers').updateOne(
    { id: req.user.id },
    {
      $set: {
        courses: courseList,
        updated_at: new Date().toISOString(),
      },
    }
  );

  return res.json({ ok: true, courses: courseList });
});

module.exports = router;
