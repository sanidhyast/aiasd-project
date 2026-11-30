const studentRepo = require('../data/StudentRepository');
const teacherRepo = require('../data/TeacherRepository');
const attendanceRepo = require('../data/AttendanceRepository');
const { notificationRepository } = require('../data/NotificationRepository');
const emailLegacy = require('../../email_service');
const { hashPw, DEFAULT_TEACHER_PASSWORD } = require('../../middleware/auth');

class AcademicManagementModule {
  // --- Teacher Admin Actions ---
  async listTeachers(status) {
    const filter = {};
    if (status) filter.status = status;
    return teacherRepo.list(filter);
  }

  async getTeacher(id) {
    const t = await teacherRepo.findById(id, { _id: 0, password_hash: 0 });
    if (!t) {
      const err = new Error('Teacher not found');
      err.status = 404;
      throw err;
    }
    return t;
  }

  async approveTeacher(id) {
    const t = await teacherRepo.findById(id);
    if (!t) {
      const err = new Error('Teacher not found');
      err.status = 404;
      throw err;
    }

    await teacherRepo.update(id, {
      status: 'approved',
      password_hash: hashPw(DEFAULT_TEACHER_PASSWORD),
      must_change_password: true,
      approved_at: new Date().toISOString(),
    });

    if (t.email) {
      await emailLegacy.send_email(
        t.email,
        'Your account has been approved',
        emailLegacy.teacher_approved(t.name, t.employee_id, DEFAULT_TEACHER_PASSWORD)
      );
    }

    return {
      ok: true,
      employee_id: t.employee_id,
      default_password: DEFAULT_TEACHER_PASSWORD,
    };
  }

  async rejectTeacher(id) {
    const t = await teacherRepo.findById(id);
    if (!t) {
      const err = new Error('Teacher not found');
      err.status = 404;
      throw err;
    }

    await teacherRepo.update(id, {
      status: 'rejected',
      rejected_at: new Date().toISOString(),
    });

    if (t.email) {
      await emailLegacy.send_email(
        t.email,
        'Registration rejected',
        emailLegacy.teacher_rejected(t.name, t.employee_id)
      );
    }

    return { ok: true };
  }

  async deleteTeacher(id, reason) {
    const t = await teacherRepo.findById(id);
    if (!t) {
      const err = new Error('Teacher not found');
      err.status = 404;
      throw err;
    }

    await teacherRepo.delete(id);
    if (t.email) {
      const html = emailLegacy.account_removed(t.name, t.employee_id, reason, 'teacher');
      await emailLegacy.send_email(t.email, 'Account removed', html);
    }

    return { ok: true };
  }

  // --- Student Admin Actions ---
  async listStudents(semester, division) {
    const filter = {};
    if (semester) filter.semester = String(semester);
    if (division) filter.division = String(division);
    return studentRepo.list(filter);
  }

  async editStudent(id, payload) {
    const { name, email, branch, semester, division, roll_number } = payload;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (email !== undefined) updates.email = String(email).toLowerCase().trim();
    if (branch !== undefined) updates.branch = branch;
    if (semester !== undefined) updates.semester = String(semester);
    if (division !== undefined) updates.division = String(division);
    if (roll_number !== undefined) updates.roll_number = roll_number;

    if (Object.keys(updates).length === 0) {
      const err = new Error('No fields to update');
      err.status = 400;
      throw err;
    }

    const res = await studentRepo.update(id, updates);
    if (res.matchedCount === 0) {
      const err = new Error('Student not found');
      err.status = 404;
      throw err;
    }

    return { ok: true, updated: Object.keys(updates) };
  }

  async deleteStudent(id, reason) {
    const s = await studentRepo.findById(id);
    if (!s) {
      const err = new Error('Student not found');
      err.status = 404;
      throw err;
    }

    await studentRepo.delete(id);
    await attendanceRepo.deleteByStudent(id);
    await notificationRepository.deleteByStudent(id);

    if (s.email) {
      const html = emailLegacy.account_removed(s.name, s.usn, reason, 'student');
      await emailLegacy.send_email(s.email, 'Account removed', html);
    }

    return { ok: true };
  }

  // --- Course Updates ---
  async updateTeacherCourses(teacherId, courses) {
    const courseList = Array.isArray(courses)
      ? courses
          .filter((c) => c && c.name && c.name.trim())
          .map((c) => ({
            name: c.name.trim(),
            code: (c.code || '').trim().toUpperCase(),
          }))
      : [];

    await teacherRepo.update(teacherId, {
      courses: courseList,
      updated_at: new Date().toISOString(),
    });

    return { ok: true, courses: courseList };
  }
}

module.exports = new AcademicManagementModule();
