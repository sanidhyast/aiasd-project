const { v4: uuidv4 } = require('uuid');
const sessionRepo = require('../data/SessionRepository');
const studentRepo = require('../data/StudentRepository');

class SessionService {
  async createSession(teacherUser, payload) {
    const { semester, division, lecture, course_code, time_from, time_to, branch } = payload;
    if (!semester || !division || !lecture || !time_from || !time_to) {
      const err = new Error('Missing required session parameters');
      err.status = 400;
      throw err;
    }

    const sid = uuidv4();
    const doc = {
      id: sid,
      teacher_id: teacherUser.id,
      teacher_name: teacherUser.name,
      semester: String(semester),
      division: String(division),
      lecture,
      course_code: (course_code || '').trim().toUpperCase(),
      branch: branch || '',
      time_from,
      time_to,
      date: new Date().toISOString().split('T')[0],
      status: 'open',
      attendance: [],
      created_at: new Date().toISOString(),
    };

    return sessionRepo.create(doc);
  }

  async listTeacherSessions(teacherId) {
    return sessionRepo.listByTeacher(teacherId);
  }

  async getSession(sessionId, teacherId) {
    const sess = await sessionRepo.findByIdAndTeacher(sessionId, teacherId);
    if (!sess) {
      const err = new Error('Session not found');
      err.status = 404;
      throw err;
    }
    return sess;
  }

  async getSessionStudents(sessionId, teacherId) {
    const sess = await this.getSession(sessionId, teacherId);
    return studentRepo.findByClass(sess.semester, sess.division);
  }

  async reopenSession(sessionId, teacherId) {
    const sess = await this.getSession(sessionId, teacherId);
    await sessionRepo.update(sessionId, { status: 'open' }, { completed_at: '' });
    return { ok: true };
  }
}

module.exports = new SessionService();
