const authService = require('./authentication/AuthService');
const roleService = require('./authorization/RoleService');

class AccessControlModule {
  constructor() {
    this.authService = authService;
    this.roleService = roleService;
  }

  getAuthService() {
    return this.authService;
  }

  getRoleService() {
    return this.roleService;
  }
}

module.exports = new AccessControlModule();
