# AI-Based Attendance Management System - Node.js Backend

Full Node.js backend rewrite of the AI-Based Attendance Management System adhering to **SRS v1.0** specifications and maintaining exact functional and API contract parity with the Python FastAPI backend (`server.py`, `face_service.py`, `email_service.py`).

---

## 🚀 Key Features & SRS Compliance

- **Role-Based Access Control (SRS FR-01, FR-05)**:
  - Unified authentication for **Students** (`USN`), **Teachers** (`Employee ID`), and **Admin** (`ADMIN`).
  - Strict JWT Bearer token authentication (`HS256`, 7-day validity).
  - Admin hardcoded credentials (`ADMIN` / `12345`).
- **Student Registration & Dashboard (SRS FR-02, FR-17, FR-18, FR-19)**:
  - Student registration with USN, branch, semester, division, roll number, and password.
  - Per-student attendance statistics (`total`, `present`, `absent`, `percentage`).
  - Attendance history and real-time push notifications.
- **Teacher Registration & Approval (SRS FR-03, FR-04, FR-09, FR-10, FR-11, FR-20)**:
  - Teacher registration request with courses and ID photograph.
  - Administrator approval workflow (generates default password `Teacher@123` with forced first-login password change).
  - Course management and attendance session creation.
- **AI Face Detection & Recognition (SRS FR-08, FR-12, FR-13, FR-14, FR-15, FR-16)**:
  - Student single face enrollment via selfie upload.
  - 512-dimensional normalized face embedding feature extraction with EXIF auto-orientation.
  - Rejection of invalid, solid color, or non-face images with `400 No face detected`.
  - Multi-image classroom photograph processing and cosine similarity matching above configurable threshold (default `0.40`).
  - Teacher verification and manual correction before saving attendance records.
- **Password Management & Email OTP (SRS FR-06, FR-07, FR-18.3)**:
  - Self-service password change.
  - 6-digit OTP password reset valid for 15 minutes.
  - Dual-mode email delivery: SendGrid API with automatic SMTP (`nodemailer`) fallback.
- **Real-Time Push Notifications (SRS 5.1, FR-17)**:
  - WebSocket notification dispatch (`/api/ws/notifications?token=...`) broadcasting instant attendance updates directly to student devices.
- **CSV Attendance Reporting**:
  - Session-level and merged multi-session CSV downloads formatted with metadata headers and comma-separated roll numbers for Present and Absent students.

---

## 📁 Project Structure (Modular Domain Architecture)

```
C:\Users\stpla\OneDrive\Desktop\AI\
├── src/
│   ├── access-control/
│   │   ├── authentication/
│   │   │   └── AuthService.js
│   │   ├── authorization/
│   │   │   └── RoleService.js
│   │   └── AccessControlModule.js
│   │
│   ├── attendance-session/
│   │   ├── SessionService.js
│   │   ├── AttendanceService.js
│   │   └── AttendanceSessionModule.js
│   │
│   ├── face-recognition/
│   │   ├── FaceDetectionService.js
│   │   ├── FaceEmbeddingService.js
│   │   ├── FaceMatcherService.js
│   │   └── FaceRecognitionModule.js
│   │
│   ├── notification-email/
│   │   ├── EmailService.js
│   │   ├── OtpService.js
│   │   └── NotificationEmailModule.js
│   │
│   ├── academic-management/
│   │   └── AcademicManagementModule.js
│   │
│   ├── data/
│   │   ├── Database.js
│   │   ├── StudentRepository.js
│   │   ├── TeacherRepository.js
│   │   ├── SessionRepository.js
│   │   ├── AttendanceRepository.js
│   │   └── NotificationRepository.js
│   │
│   └── models/
│       ├── index.js
│       ├── User.js
│       ├── Student.js
│       ├── Teacher.js
│       ├── Session.js
│       ├── Attendance.js
│       ├── Notification.js
│       └── PasswordReset.js
│
├── middleware/
│   └── auth.js           # JWT authentication and role-based guards
├── routes/
│   ├── auth.js           # Login, registration, password change, OTP reset
│   ├── students.js       # Face upload, student profile, attendance, notifications
│   ├── teachers.js       # Teacher profile, course management
│   ├── sessions.js       # Session creation, face recognition, saving, CSV export
│   └── admin.js          # Teacher review/approval, student management
├── utils/
│   └── csv.js            # Formatter for single and merged session CSV exports
├── tests/
│   └── test_runner.js    # Automated test suite (18 test scenarios)
├── server.js             # Main Express & WebSocket server
├── db.js                 # MongoDB connection and index initialization
├── face_service.js       # Face detection, 512-d embeddings, and cosine matching
├── email_service.js      # SendGrid & SMTP email service with HTML templates
├── ws_manager.js         # Real-time WebSocket connection manager
├── package.json          # Node.js dependencies and scripts
└── .env                  # Active environment variables
```

---

## ⚙️ Configuration (.env)

Create or edit `.env` in the root folder:

```env
PORT=8000
MONGO_URL=mongodb://localhost:27017
DB_NAME=attendance_db
JWT_SECRET=change-me-please-32-chars-minimum-xxx

# SendGrid Configuration (optional)
SENDGRID_API_KEY=
SENDGRID_FROM_EMAIL=no-reply@example.com
SENDGRID_FROM_NAME=Attendance System

# SMTP Configuration (fallback for email/OTP)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=
EMAIL_PASS=
```

---

## 🛠️ Installation & Running

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Automated Tests
```bash
npm test
```

### 3. Start the Server
```bash
npm start
```
Or for development with auto-reload:
```bash
npm run dev
```

The API will be available at `http://localhost:8000/api/` and the WebSocket endpoint at `ws://localhost:8000/api/ws/notifications?token=<JWT_TOKEN>`.

---

## 📡 Complete API Reference

### 🔐 Authentication (`/api/auth`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Unified login (`identifier`: USN / Employee ID / `ADMIN`, `password`) |
| `POST` | `/api/auth/login-teacher` | Public | Teacher login (compatibility endpoint) |
| `POST` | `/api/auth/login-student` | Public | Student login (compatibility endpoint) |
| `POST` | `/api/auth/register-student` | Public | Register student account |
| `POST` | `/api/auth/register-teacher-request` | Public | Submit teacher registration for admin approval |
| `GET` | `/api/auth/me` | Authenticated | Retrieve current user profile |
| `POST` | `/api/auth/change-password` | Authenticated | Change current password |
| `POST` | `/api/auth/forgot-password` | Public | Send 15-minute 6-digit OTP to user email |
| `POST` | `/api/auth/reset-password` | Public | Validate OTP and set new password |

### 🎓 Student Endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/upload-face` | Student | Upload selfie base64 to register facial embedding |
| `GET` | `/api/students/me` | Student | Retrieve student profile (excluding embeddings & password) |
| `GET` | `/api/attendance/student` | Student | View attendance statistics (`total`, `present`, `absent`, `percentage`, `records`) |
| `GET` | `/api/notifications` | Student | List attendance notifications |
| `PUT` | `/api/notifications/:note_id/read` | Student | Mark notification as read |

### 👨‍🏫 Teacher Endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/teachers/me` | Teacher | Retrieve teacher profile and assigned courses |
| `PUT` | `/api/teachers/me/courses` | Teacher | Update teacher course list |
| `POST` | `/api/sessions` | Teacher | Create new attendance session |
| `GET` | `/api/sessions` | Teacher | List all sessions created by this teacher |
| `GET` | `/api/sessions/:session_id` | Teacher | Retrieve session details |
| `GET` | `/api/sessions/:session_id/students` | Teacher | Retrieve student roster for the session's class |
| `PUT` | `/api/sessions/:session_id/reopen` | Teacher | Reopen a completed session |
| `POST` | `/api/sessions/:session_id/recognize` | Teacher | Run AI face recognition on uploaded classroom photos |
| `POST` | `/api/sessions/:session_id/save-attendance` | Teacher | Save verified attendance records & push live notifications |
| `GET` | `/api/sessions/:session_id/export` | Teacher | Export single session attendance to CSV |
| `POST` | `/api/sessions/export-merged` | Teacher | Export multiple sessions to merged CSV |

### 🛡️ Administrative Endpoints (`/api/admin`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/admin/teachers` | Admin | List teachers (optional filter: `?status=pending\|approved\|rejected`) |
| `GET` | `/api/admin/teachers/:id` | Admin | View teacher details and ID photo |
| `POST` | `/api/admin/teachers/:id/approve` | Admin | Approve teacher and issue default password `Teacher@123` |
| `POST` | `/api/admin/teachers/:id/reject` | Admin | Reject teacher registration |
| `DELETE` | `/api/admin/teachers/:id` | Admin | Delete teacher account (optional `?reason=...`) |
| `GET` | `/api/admin/students` | Admin | List students (optional filter: `?semester=...&division=...`) |
| `PUT` | `/api/admin/students/:id` | Admin | Edit student academic or personal information |
| `DELETE` | `/api/admin/students/:id` | Admin | Cascade delete student, attendance records, and notifications |

### ⚡ WebSocket Real-Time Endpoint

- **URL**: `ws://<HOST>:<PORT>/api/ws/notifications?token=<STUDENT_JWT_TOKEN>`
- Authenticates token query parameter.
- Automatically pushes notification payloads to students when teacher executes `/save-attendance`.
