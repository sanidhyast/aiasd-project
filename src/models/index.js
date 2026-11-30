/**
 * Models defining application domain entities and schemas.
 */

class User {
  constructor({ id, name, email, role, created_at, updated_at }) {
    this.id = id;
    this.name = name;
    this.email = email;
    this.role = role;
    this.created_at = created_at || new Date().toISOString();
    this.updated_at = updated_at;
  }
}

class Student extends User {
  constructor({
    id,
    name,
    usn,
    email,
    branch,
    roll_number,
    semester,
    division,
    password_hash,
    embeddings = [],
    face_registered = false,
    created_at,
    updated_at,
  }) {
    super({ id, name, email, role: 'student', created_at, updated_at });
    this.usn = usn ? usn.toUpperCase().trim() : '';
    this.branch = branch || '';
    this.roll_number = String(roll_number || '');
    this.semester = String(semester || '');
    this.division = String(division || '');
    this.password_hash = password_hash;
    this.embeddings = embeddings;
    this.face_registered = Boolean(face_registered);
  }
}

class Teacher extends User {
  constructor({
    id,
    employee_id,
    name,
    email,
    courses = [],
    id_photo_base64 = '',
    status = 'pending',
    password_hash = null,
    must_change_password = false,
    approved_at = null,
    rejected_at = null,
    created_at,
    updated_at,
  }) {
    super({ id, name, email, role: 'teacher', created_at, updated_at });
    this.employee_id = employee_id ? employee_id.toUpperCase().trim() : '';
    this.courses = Array.isArray(courses) ? courses : [];
    this.id_photo_base64 = id_photo_base64;
    this.status = status; // 'pending' | 'approved' | 'rejected'
    this.password_hash = password_hash;
    this.must_change_password = Boolean(must_change_password);
    this.approved_at = approved_at;
    this.rejected_at = rejected_at;
  }
}

class Session {
  constructor({
    id,
    teacher_id,
    teacher_name,
    semester,
    division,
    lecture,
    course_code = '',
    branch = '',
    time_from,
    time_to,
    date,
    status = 'open',
    attendance = [],
    completed_at = null,
    created_at,
  }) {
    this.id = id;
    this.teacher_id = teacher_id;
    this.teacher_name = teacher_name;
    this.semester = String(semester || '');
    this.division = String(division || '');
    this.lecture = lecture || '';
    this.course_code = course_code ? course_code.toUpperCase().trim() : '';
    this.branch = branch || '';
    this.time_from = time_from;
    this.time_to = time_to;
    this.date = date || new Date().toISOString().split('T')[0];
    this.status = status; // 'open' | 'completed'
    this.attendance = attendance;
    this.completed_at = completed_at;
    this.created_at = created_at || new Date().toISOString();
  }
}

class Attendance {
  constructor({
    id,
    session_id,
    student_id,
    status,
    lecture,
    semester,
    division,
    date,
    time_from,
    time_to,
    created_at,
  }) {
    this.id = id;
    this.session_id = session_id;
    this.student_id = student_id;
    this.status = status; // 'present' | 'absent'
    this.lecture = lecture;
    this.semester = semester;
    this.division = division;
    this.date = date;
    this.time_from = time_from;
    this.time_to = time_to;
    this.created_at = created_at || new Date().toISOString();
  }
}

class Notification {
  constructor({ id, student_id, session_id, title, message, status, read = false, created_at }) {
    this.id = id;
    this.student_id = student_id;
    this.session_id = session_id;
    this.title = title;
    this.message = message;
    this.status = status;
    this.read = Boolean(read);
    this.created_at = created_at || new Date().toISOString();
  }
}

class PasswordReset {
  constructor({ email, role, user_id, otp, used = false, expires_at, created_at }) {
    this.email = email ? email.toLowerCase().trim() : '';
    this.role = role;
    this.user_id = user_id;
    this.otp = String(otp);
    this.used = Boolean(used);
    this.expires_at = expires_at;
    this.created_at = created_at || new Date().toISOString();
  }
}

module.exports = {
  User,
  Student,
  Teacher,
  Session,
  Attendance,
  Notification,
  PasswordReset,
};
