/**
 * WebSocket Connection Manager for real-time student notifications.
 */

class ConnectionManager {
  constructor() {
    // Map of student_id -> Set of WebSocket clients
    this.active = new Map();
  }

  connect(studentId, ws) {
    if (!this.active.has(studentId)) {
      this.active.set(studentId, new Set());
    }
    this.active.get(studentId).add(ws);
    console.log(`[WS] Student connected: ${studentId} (total active: ${this.active.get(studentId).size})`);
  }

  disconnect(studentId, ws) {
    if (this.active.has(studentId)) {
      const set = this.active.get(studentId);
      set.delete(ws);
      if (set.size === 0) {
        this.active.delete(studentId);
      }
      console.log(`[WS] Student disconnected: ${studentId}`);
    }
  }

  sendToStudent(studentId, message) {
    if (!this.active.has(studentId)) return;
    const conns = this.active.get(studentId);
    const text = typeof message === 'string' ? message : JSON.stringify(message);

    for (const ws of conns) {
      if (ws.readyState === 1) { // WebSocket.OPEN
        try {
          ws.send(text);
        } catch (err) {
          console.warn(`[WS] Error sending message to student ${studentId}:`, err.message);
        }
      }
    }
  }
}

const wsManager = new ConnectionManager();

module.exports = {
  wsManager,
  ConnectionManager,
};
