const sessionService = require('./SessionService');
const attendanceService = require('./AttendanceService');

class AttendanceSessionModule {
  constructor() {
    this.sessionService = sessionService;
    this.attendanceService = attendanceService;
  }

  getSessionService() {
    return this.sessionService;
  }

  getAttendanceService() {
    return this.attendanceService;
  }
}

module.exports = new AttendanceSessionModule();
