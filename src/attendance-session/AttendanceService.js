const { v4: uuidv4 } = require('uuid');
const sessionRepo = require('../data/SessionRepository');
const attendanceRepo = require('../data/AttendanceRepository');
const { notificationRepository } = require('../data/NotificationRepository');
const studentRepo = require('../data/StudentRepository');
const { wsManager } = require('../../ws_manager');
const { formatSessionsCsv } = require('../../utils/csv');

class AttendanceService {
  async saveAttendance(sessionId, teacherUser, entries) {
    if (!Array.isArray(entries)) {
      const err = new Error('Attendance entries must be an array');
      err.status = 400;
      throw err;
    }

    const sess = await sessionRepo.findByIdAndTeacher(sessionId, teacherUser.id);
    if (!sess) {
      const err = new Error('Session not found');
      err.status = 404;
      throw err;
    }

    const normalizedEntries = entries.map((e) => ({
      student_id: e.student_id,
      status: e.status,
    }));

    const now = new Date().toISOString();
    await sessionRepo.update(sessionId, {
      attendance: normalizedEntries,
      status: 'completed',
      completed_at: now,
    });

    // Delete prior entries & notifications for this session
    await attendanceRepo.deleteBySession(sessionId);
    await notificationRepository.deleteBySession(sessionId);

    const rows = [];
    const notes = [];

    for (const e of normalizedEntries) {
      const statusUpper = (e.status || '').toUpperCase();
      rows.push({
        id: uuidv4(),
        session_id: sessionId,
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
        session_id: sessionId,
        title: `Attendance: ${sess.lecture}`,
        message: `You were marked ${statusUpper} for ${sess.lecture} on ${sess.date} (${sess.time_from}–${sess.time_to})`,
        status: e.status,
        read: false,
        created_at: now,
      });
    }

    if (rows.length > 0) {
      await attendanceRepo.insertMany(rows);
    }
    if (notes.length > 0) {
      await notificationRepository.insertMany(notes);
    }

    // Broadcast WebSocket notifications
    for (const n of notes) {
      const copy = { ...n };
      delete copy._id;
      wsManager.sendToStudent(n.student_id, {
        type: 'notification',
        data: copy,
      });
    }

    return { ok: true, saved: rows.length };
  }

  async getStudentAttendance(studentId) {
    const rows = await attendanceRepo.findByStudent(studentId);
    const total = rows.length;
    const present = rows.filter((r) => r.status === 'present').length;
    const absent = total - present;
    const percentage = total ? Math.round((present / total) * 1000) / 10 : 0.0;

    return { total, present, absent, percentage, records: rows };
  }

  async exportSingleSessionCsv(sessionId, teacherId) {
    const sess = await sessionRepo.findByIdAndTeacher(sessionId, teacherId);
    if (!sess) {
      const err = new Error('Session not found');
      err.status = 404;
      throw err;
    }

    const rows = await attendanceRepo.findBySession(sessionId);
    const studentIds = rows.map((r) => r.student_id);
    const students = await studentRepo.list({ id: { $in: studentIds } });
    const smap = {};
    for (const s of students) smap[s.id] = s;

    const csvText = formatSessionsCsv([sess], { [sess.id]: rows }, smap);
    const safeLecture = (sess.lecture || 'lecture').replace(/\s+/g, '_');
    const filename = `attendance_${safeLecture}_${sess.date}.csv`;

    return { csvText, filename };
  }

  async exportMergedCsv(sessionIds, teacherId) {
    if (!Array.isArray(sessionIds) || sessionIds.length === 0) {
      const err = new Error('No sessions selected');
      err.status = 400;
      throw err;
    }

    const sessions = await sessionRepo.findManyByIdsAndTeacher(sessionIds, teacherId);
    if (!sessions || sessions.length === 0) {
      const err = new Error('No matching sessions');
      err.status = 404;
      throw err;
    }

    const order = {};
    sessionIds.forEach((id, idx) => { order[id] = idx; });
    sessions.sort((a, b) => (order[a.id] ?? 9999) - (order[b.id] ?? 9999));

    const validIds = sessions.map((s) => s.id);
    const rows = await attendanceRepo.findBySessions(validIds);

    const rowsBySession = {};
    const studentIds = new Set();
    for (const r of rows) {
      if (!rowsBySession[r.session_id]) rowsBySession[r.session_id] = [];
      rowsBySession[r.session_id].push(r);
      studentIds.add(r.student_id);
    }

    const students = await studentRepo.list({ id: { $in: Array.from(studentIds) } });
    const smap = {};
    for (const s of students) smap[s.id] = s;

    const csvText = formatSessionsCsv(sessions, rowsBySession, smap);
    const timestamp = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 15);
    const filename = `attendance_merged_${timestamp}.csv`;

    return { csvText, filename };
  }
}

module.exports = new AttendanceService();
