const { v4: uuidv4 } = require('uuid');
const studentRepo = require('../../data/StudentRepository');
const teacherRepo = require('../../data/TeacherRepository');
const {
  ADMIN_ID,
  ADMIN_PASSWORD,
  hashPw,
  verifyPw,
  makeToken,
} = require('../../../middleware/auth');

class AuthService {
  async login(identifier, password) {
    if (!identifier || !password) {
      const err = new Error('Invalid credentials');
      err.status = 401;
      throw err;
    }

    const ident = identifier.trim();

    // 1. Admin login
    if (ident === ADMIN_ID && password === ADMIN_PASSWORD) {
      return {
        token: makeToken(ADMIN_ID, 'admin'),
        user: { id: ADMIN_ID, name: 'Admin', role: 'admin' },
      };
    }

    const identUpper = ident.toUpperCase();

    // 2. Teacher login
    const teacher = await teacherRepo.findByEmployeeId(identUpper);
    if (teacher) {
      if (teacher.status !== 'approved') {
        const err = new Error(`Account ${teacher.status || 'pending'} — contact admin`);
        err.status = 403;
        throw err;
      }
      if (!teacher.password_hash || !verifyPw(password, teacher.password_hash)) {
        const err = new Error('Invalid credentials');
        err.status = 401;
        throw err;
      }
      return {
        token: makeToken(teacher.id, 'teacher'),
        user: {
          id: teacher.id,
          name: teacher.name,
          employee_id: teacher.employee_id,
          email: teacher.email || '',
          courses: teacher.courses || [],
          must_change_password: Boolean(teacher.must_change_password),
          role: 'teacher',
        },
      };
    }

    // 3. Student login
    const student = await studentRepo.findByUsn(identUpper);
    if (student && verifyPw(password, student.password_hash || '')) {
      return {
        token: makeToken(student.id, 'student'),
        user: {
          id: student.id,
          name: student.name,
          usn: student.usn,
          email: student.email || '',
          roll_number: student.roll_number,
          semester: student.semester,
          division: student.division,
          branch: student.branch || '',
          face_registered: Boolean(student.face_registered),
          role: 'student',
        },
      };
    }

    const err = new Error('Invalid credentials');
    err.status = 401;
    throw err;
  }

  async registerStudent(data) {
    const { name, usn, email, branch, roll_number, semester, division, password } = data;
    if (!usn || !password || !name) {
      const err = new Error('Missing required student registration fields');
      err.status = 400;
      throw err;
    }

    const usnUpper = usn.toUpperCase().trim();
    const existing = await studentRepo.findByUsn(usnUpper);
    if (existing) {
      const err = new Error('USN already registered');
      err.status = 400;
      throw err;
    }

    const sid = uuidv4();
    const studentDoc = {
      id: sid,
      name,
      usn: usnUpper,
      email: (email || '').toLowerCase().trim(),
      branch: branch || '',
      roll_number: String(roll_number || ''),
      semester: String(semester || ''),
      division: String(division || ''),
      password_hash: hashPw(password),
      embeddings: [],
      face_registered: false,
      created_at: new Date().toISOString(),
    };

    await studentRepo.create(studentDoc);

    return {
      token: makeToken(sid, 'student'),
      user: {
        id: sid,
        name,
        usn: usnUpper,
        email: studentDoc.email,
        branch: studentDoc.branch,
        roll_number: studentDoc.roll_number,
        semester: studentDoc.semester,
        division: studentDoc.division,
        face_registered: false,
        role: 'student',
      },
    };
  }

  async registerTeacherRequest(data) {
    const { employee_id, name, email, courses, id_photo_base64 } = data;
    if (!employee_id || !name || !email) {
      const err = new Error('Missing required teacher registration fields');
      err.status = 400;
      throw err;
    }

    const empId = employee_id.toUpperCase().trim();
    const existing = await teacherRepo.findByEmployeeId(empId);
    if (existing) {
      const err = new Error('Employee ID already registered or pending');
      err.status = 400;
      throw err;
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
      name,
      email: email.toLowerCase().trim(),
      courses: courseList,
      id_photo_base64: id_photo_base64 || '',
      status: 'pending',
      password_hash: null,
      created_at: new Date().toISOString(),
    };

    await teacherRepo.create(teacherDoc);
    return { ok: true, message: 'Registration submitted. Pending admin approval.' };
  }
}

module.exports = new AuthService();
