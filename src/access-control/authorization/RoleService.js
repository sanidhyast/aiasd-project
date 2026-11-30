const { decodeToken, ADMIN_ID } = require('../../../middleware/auth');
const studentRepo = require('../../data/StudentRepository');
const teacherRepo = require('../../data/TeacherRepository');

class RoleService {
  async authenticateRequest(authHeader) {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      const err = new Error('Not authenticated');
      err.status = 401;
      throw err;
    }

    const token = authHeader.substring(7).trim();
    let payload;
    try {
      payload = decodeToken(token);
    } catch (e) {
      const err = new Error(e.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token');
      err.status = 401;
      throw err;
    }

    const role = payload.role;
    if (role === 'admin') {
      return { id: ADMIN_ID, name: 'Admin', role: 'admin' };
    }

    const userId = payload.sub;
    const user = role === 'teacher'
      ? await teacherRepo.findById(userId, { _id: 0, password_hash: 0, id_photo_base64: 0 })
      : await studentRepo.findById(userId, { _id: 0, password_hash: 0, id_photo_base64: 0 });

    if (!user) {
      const err = new Error('User not found');
      err.status = 401;
      throw err;
    }

    user.role = role;
    return user;
  }

  assertRole(user, requiredRole) {
    if (!user || user.role !== requiredRole) {
      const roleLabel = requiredRole.charAt(0).toUpperCase() + requiredRole.slice(1);
      const err = new Error(`${roleLabel} access required`);
      err.status = 403;
      throw err;
    }
  }
}

module.exports = new RoleService();
