const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db');
const { requireTeacher } = require('../middleware/auth');
const faceService = require('../face_service');
const { wsManager } = require('../ws_manager');
const { formatSessionsCsv } = require('../utils/csv');

const router = express.Router();

/**
 * POST /api/sessions
 * Create a new attendance session.
 */
router.post('/', requireTeacher, async (req, res) => {
  const { semester, division, lecture, course_code, time_from, time_to, branch } = req.body || {};

  if (!semester || !division || !lecture || !time_from || !time_to) {
    return res.status(400).json({ detail: 'Missing required session parameters' });
  }

  const sid = uuidv4();
  const dateStr = new Date().toISOString().split('T')[0];

  const doc = {
    id: sid,
    teacher_id: req.user.id,
    teacher_name: req.user.name,
    semester: String(semester),
    division: String(division),
    lecture: lecture,
    course_code: (course_code || '').trim().toUpperCase(),
    branch: branch || '',
    time_from: time_from,
    time_to: time_to,
    date: dateStr,
    status: 'open',
    attendance: [],
    created_at: new Date().toISOString(),
  };

  const db = getDb();
  await db.collection('sessions').insertOne(doc);

  const responseDoc = { ...doc };
  delete responseDoc._id;
  return res.json(responseDoc);
});

/**
 * GET /api/sessions
 * List all sessions created by the authenticated teacher.
 */
router.get('/', requireTeacher, async (req, res) => {
  const db = getDb();
  const sessions = await db
    .collection('sessions')
    .find({ teacher_id: req.user.id }, { projection: { _id: 0 } })
    .sort({ created_at: -1 })
    .limit(500)
    .toArray();

  return res.json(sessions);
});

/**
 * POST /api/sessions/export-merged
 * Export multiple sessions into a single merged CSV file.
 * NOTE: Defined BEFORE /:session_id to avoid route collision!
 */
router.post('/export-merged', requireTeacher, async (req, res) => {
  const { session_ids } = req.body || {};
  if (!Array.isArray(session_ids) || session_ids.length === 0) {
    return res.status(400).json({ detail: 'No sessions selected' });
  }

  const db = getDb();
  const sessions = await db
    .collection('sessions')
    .find({ id: { $in: session_ids }, teacher_id: req.user.id }, { projection: { _id: 0 } })
    .toArray();

  if (!sessions || sessions.length === 0) {
    return res.status(404).json({ detail: 'No matching sessions' });
  }

  // Preserve request order of session_ids
  const orderMap = {};
  session_ids.forEach((id, idx) => {
    orderMap[id] = idx;
  });
  sessions.sort((a, b) => (orderMap[a.id] ?? 9999) - (orderMap[b.id] ?? 9999));

  const validSessionIds = sessions.map((s) => s.id);
  const rows = await db
    .collection('attendance')
    .find({ session_id: { $in: validSessionIds } }, { projection: { _id: 0 } })
    .toArray();

  const rowsBySession = {};
  const studentIdsSet = new Set();
  for (const r of rows) {
    if (!rowsBySession[r.session_id]) rowsBySession[r.session_id] = [];
    rowsBySession[r.session_id].push(r);
    studentIdsSet.add(r.student_id);
  }

  const students = await db
    .collection('students')
    .find(
      { id: { $in: Array.from(studentIdsSet) } },
      { projection: { _id: 0, id: 1, name: 1, usn: 1, roll_number: 1 } }
    )
    .toArray();

  const smap = {};
  for (const s of students) {
    smap[s.id] = s;
  }

  const csvText = formatSessionsCsv(sessions, rowsBySession, smap);
  const timestamp = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 15);
  const filename = `attendance_merged_${timestamp}.csv`;

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(csvText);
});

/**
 * GET /api/sessions/:session_id
 */
router.get('/:session_id', requireTeacher, async (req, res) => {
  const { session_id } = req.params;
  const db = getDb();

  const sess = await db
    .collection('sessions')
    .findOne({ id: session_id, teacher_id: req.user.id }, { projection: { _id: 0 } });

  if (!sess) {
    return res.status(404).json({ detail: 'Session not found' });
  }

  return res.json(sess);
});

/**
 * GET /api/sessions/:session_id/students
 * Return class roster for the session's semester & division.
 */
router.get('/:session_id/students', requireTeacher, async (req, res) => {
  const { session_id } = req.params;
  const db = getDb();

  const sess = await db.collection('sessions').findOne({ id: session_id, teacher_id: req.user.id });
  if (!sess) {
    return res.status(404).json({ detail: 'Session not found' });
  }

  const students = await db
    .collection('students')
    .find(
      { semester: sess.semester, division: sess.division },
      { projection: { _id: 0, password_hash: 0, embeddings: 0 } }
    )
    .sort({ roll_number: 1 })
    .limit(5000)
    .toArray();

  return res.json(students);
});

/**
 * PUT /api/sessions/:session_id/reopen
 */
router.put('/:session_id/reopen', requireTeacher, async (req, res) => {
  const { session_id } = req.params;
  const db = getDb();

  const sess = await db.collection('sessions').findOne({ id: session_id, teacher_id: req.user.id });
  if (!sess) {
    return res.status(404).json({ detail: 'Session not found' });
  }

  await db.collection('sessions').updateOne(
    { id: session_id },
    {
      $set: { status: 'open' },
      $unset: { completed_at: '' },
    }
  );

  return res.json({ ok: true });
});

/**
 * POST /api/sessions/:session_id/recognize
 * Process classroom images with face detection & recognition.
 */
router.post('/:session_id/recognize', requireTeacher, async (req, res) => {
  const { session_id } = req.params;
  const { images_base64, threshold = 0.40 } = req.body || {};

  if (!Array.isArray(images_base64) || images_base64.length === 0) {
    return res.status(400).json({ detail: 'No images provided for recognition' });
  }

  const db = getDb();
  const sess = await db.collection('sessions').findOne({ id: session_id, teacher_id: req.user.id });
  if (!sess) {
    return res.status(404).json({ detail: 'Session not found' });
  }

  const students = await db
    .collection('students')
    .find(
      { semester: sess.semester, division: sess.division, face_registered: true },
      { projection: { _id: 0, password_hash: 0 } }
    )
    .toArray();

  if (!students || students.length === 0) {
    return res.status(400).json({ detail: 'No registered students with face data for this class.' });
  }

  const matchedIds = new Set();
  const matchDetails = {};
  let totalDetected = 0;

  for (const b64 of images_base64) {
    let faces = [];
    try {
      faces = await faceService.detect_and_embed(b64);
    } catch (err) {
      console.warn('[Recognize] Face detection error:', err.message);
      continue;
    }

    totalDetected += faces.length;
    for (const face of faces) {
      const matchResult = faceService.match_embedding(
        face.embedding,
        students.map((s) => ({
          id: s.id,
          name: s.name,
          embeddings: s.embeddings || [],
        })),
        threshold
      );

      if (matchResult) {
        const [stud, sim] = matchResult;
        if (!matchDetails[stud.id] || sim > matchDetails[stud.id]) {
          matchDetails[stud.id] = sim;
        }
        matchedIds.add(stud.id);
      }
    }
  }

  const result = students.map((s) => ({
    student_id: s.id,
    name: s.name,
    usn: s.usn,
    roll_number: s.roll_number,
    status: matchedIds.has(s.id) ? 'present' : 'absent',
    similarity: matchDetails[s.id] ?? null,
  }));

  result.sort((a, b) =>
    String(a.roll_number).localeCompare(String(b.roll_number), undefined, { numeric: true })
  );

  return res.json({
    total_faces_detected: totalDetected,
    total_matched: matchedIds.size,
    total_students: students.length,
    attendance: result,
  });
});

/**
 * POST /api/sessions/:session_id/save-attendance
 * Save finalized attendance, generate records and live student notifications.
 */
router.post('/:session_id/save-attendance', requireTeacher, async (req, res) => {
  const { session_id } = req.params;
  const { entries } = req.body || {};

  if (!Array.isArray(entries)) {
    return res.status(400).json({ detail: 'Attendance entries must be an array' });
  }

  const db = getDb();
  const sess = await db.collection('sessions').findOne({ id: session_id, teacher_id: req.user.id });
  if (!sess) {
    return res.status(404).json({ detail: 'Session not found' });
  }

  const normalizedEntries = entries.map((e) => ({
    student_id: e.student_id,
    status: e.status,
  }));

  const now = new Date().toISOString();
  await db.collection('sessions').updateOne(
    { id: session_id },
    {
      $set: {
        attendance: normalizedEntries,
        status: 'completed',
        completed_at: now,
      },
    }
  );

  // Clear existing attendance and notification records for this session
  await db.collection('attendance').deleteMany({ session_id });
  await db.collection('notifications').deleteMany({ session_id });

  const rows = [];
  const notes = [];

  for (const e of normalizedEntries) {
    const statusUpper = (e.status || '').toUpperCase();
    rows.push({
      id: uuidv4(),
      session_id: session_id,
      student_id: e.student_id,
      status: e.status,
      lecture: sess.lecture,
      semester: sess.semester,
      division: sess.division,
      date: sess.date,
      time_from: sess.time_from,
      time_to: sess.time_to,
      created_at: now,
    });

    notes.push({
      id: uuidv4(),
      student_id: e.student_id,
      session_id: session_id,
      title: `Attendance: ${sess.lecture}`,
      message: `You were marked ${statusUpper} for ${sess.lecture} on ${sess.date} (${sess.time_from}–${sess.time_to})`,
      status: e.status,
      read: false,
      created_at: now,
    });
  }

  if (rows.length > 0) {
    await db.collection('attendance').insertMany(rows);
  }
  if (notes.length > 0) {
    await db.collection('notifications').insertMany(notes);
  }

  // Real-time WebSocket dispatch to each student
  for (const n of notes) {
    const payload = { ...n };
    delete payload._id;
    wsManager.sendToStudent(n.student_id, {
      type: 'notification',
      data: payload,
    });
  }

  return res.json({ ok: true, saved: rows.length });
});

/**
 * GET /api/sessions/:session_id/export
 * Export attendance records for a single session to CSV.
 */
router.get('/:session_id/export', requireTeacher, async (req, res) => {
  const { session_id } = req.params;
  const db = getDb();

  const sess = await db
    .collection('sessions')
    .findOne({ id: session_id, teacher_id: req.user.id }, { projection: { _id: 0 } });

  if (!sess) {
    return res.status(404).json({ detail: 'Session not found' });
  }

  const rows = await db
    .collection('attendance')
    .find({ session_id }, { projection: { _id: 0 } })
    .toArray();

  const studentIds = rows.map((r) => r.student_id);
  const students = await db
    .collection('students')
    .find(
      { id: { $in: studentIds } },
      { projection: { _id: 0, id: 1, name: 1, usn: 1, roll_number: 1 } }
    )
    .toArray();

  const smap = {};
  for (const s of students) {
    smap[s.id] = s;
  }

  const csvText = formatSessionsCsv([sess], { [sess.id]: rows }, smap);
  const safeLecture = (sess.lecture || 'lecture').replace(/\s+/g, '_');
  const filename = `attendance_${safeLecture}_${sess.date}.csv`;

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(csvText);
});

module.exports = router;
