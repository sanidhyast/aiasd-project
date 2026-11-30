# AI-Based Attendance Management System: Architecture Artifact (File Structure)

## 1. High-Level Architecture Overview

The backend architecture follows a **Modular Domain-Driven Design (Service-Module-Repository-Model pattern)**. Each domain module encapsulates its own business logic, domain services, and module coordinator, completely decoupling persistence (Data Layer) and domain schemas (Models Layer).

```mermaid
graph TD
    Client["Client (Web / Mobile Frontend)"] --> API["API Layer (Express Routers & Middleware)"]
    API --> Modules["Domain Modules Layer"]
    
    subgraph "Domain Modules Layer (src/)"
        ACM["access-control/ (AccessControlModule)"]
        ASM["attendance-session/ (AttendanceSessionModule)"]
        FRM["face-recognition/ (FaceRecognitionModule)"]
        NEM["notification-email/ (NotificationEmailModule)"]
        AMM["academic-management/ (AcademicManagementModule)"]
    end
    
    subgraph "Persistence & Repository Layer (src/data/)"
        Repo["Repositories (Student, Teacher, Session, Attendance, Notification)"]
        DB["Database (MongoDB Driver & Indexes)"]
    end

    subgraph "Domain Models (src/models/)"
        Models["User, Student, Teacher, Session, Attendance, Notification, PasswordReset"]
    end

    Modules --> Repo
    Repo --> DB
    Modules -.uses.-> Models
    Repo -.hydrates.-> Models
```

---

## 2. Complete Modular File Structure

```text
AI-Attendance-System/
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
│   │   ├── WebSocketService.js
│   │   └── NotificationEmailModule.js
│   │
│   ├── academic-management/
│   │   ├── StudentService.js
│   │   ├── TeacherService.js
│   │   ├── CourseService.js
│   │   └── AcademicManagementModule.js
│   │
│   ├── data/
│   │   ├── UserRepository.js
│   │   ├── StudentRepository.js
│   │   ├── TeacherRepository.js
│   │   ├── SessionRepository.js
│   │   ├── AttendanceRepository.js
│   │   ├── NotificationRepository.js
│   │   ├── PasswordResetRepository.js
│   │   └── Database.js
│   │
│   └── models/
│       ├── User.js
│       ├── Student.js
│       ├── Teacher.js
│       ├── Session.js
│       ├── Attendance.js
│       ├── Notification.js
│       ├── PasswordReset.js
│       └── index.js
│
├── middleware/
│   └── auth.js
├── routes/
│   ├── auth.js
│   ├── students.js
│   ├── teachers.js
│   ├── sessions.js
│   └── admin.js
├── utils/
│   └── csv.js
├── tests/
│   └── test_runner.js
├── server.js
├── db.js
├── face_service.js
├── email_service.js
├── ws_manager.js
├── package.json
└── .env
```

---

## 3. Module & Responsibility Breakdown

### 1. `access-control/`
* **`authentication/AuthService.js`**: Handles unified login for Student, Teacher, and Admin, password hashing (bcrypt), JWT generation, student registration, and teacher registration requests.
* **`authorization/RoleService.js`**: Validates JWT Bearer tokens, resolves current user identities, and enforces role-based access guards (`require_student`, `require_teacher`, `require_admin`).
* **`AccessControlModule.js`**: Central facade coordinating authentication and authorization across the application.

### 2. `attendance-session/`
* **`SessionService.js`**: Handles session creation, roster retrieval, and session reopening.
* **`AttendanceService.js`**: Persists verified attendance records, generates single & merged CSV downloads, and triggers live WebSocket push notifications to students.
* **`AttendanceSessionModule.js`**: Coordinator for attendance operations and session lifecycles.

### 3. `face-recognition/`
* **`FaceDetectionService.js`**: Normalizes base64 images, auto-orients based on camera EXIF data, and validates human face presence (rejecting solid color or non-face images).
* **`FaceEmbeddingService.js`**: Extracts 512-dimensional normalized facial feature vectors.
* **`FaceMatcherService.js`**: Computes cosine similarity ($\frac{\mathbf{a} \cdot \mathbf{b}}{\|\mathbf{a}\| \|\mathbf{b}\|}$) and matches candidates above the confidence threshold (default `0.40`).
* **`FaceRecognitionModule.js`**: High-level module handling student face enrollment and multi-face classroom photo recognition.

### 4. `notification-email/`
* **`EmailService.js`**: Dual-engine email delivery via SendGrid with automatic SMTP fallback.
* **`OtpService.js`**: Generates and validates 6-digit OTP codes for password recovery (15-minute expiration).
* **`WebSocketService.js`**: Real-time push notification broadcaster (`wsManager`) to active student WebSocket clients.
* **`NotificationEmailModule.js`**: Aggregates communication and notification retrieval/read status.

### 5. `academic-management/`
* **`AcademicManagementModule.js`**: Administrative controls for approving/rejecting teachers, managing courses, editing student records, and cascading deletions.

### 6. `data/` (Repository Layer)
* **`Database.js`**: Manages MongoDB connection pooling, lifecycle, and index creation (`employee_id`, `usn`, `email`, `session_id`, `created_at`).
* **Domain Repositories**: `StudentRepository`, `TeacherRepository`, `SessionRepository`, `AttendanceRepository`, `NotificationRepository`, `PasswordResetRepository`.

### 7. `models/` (Domain Entities)
* **`User`**: Base class containing `id`, `name`, `email`, `role`, and timestamps.
* **`Student`**: Extends `User` with `usn`, `branch`, `roll_number`, `semester`, `division`, `embeddings`, and `face_registered`.
* **`Teacher`**: Extends `User` with `employee_id`, `courses`, `status`, `id_photo_base64`, and `must_change_password`.
* **`Session`**: Contains session details, course code, timetable intervals, and completion status.
* **`Attendance`**: Individual attendance entry linked to session, student, status (`present`/`absent`), and date.
* **`Notification`**: Real-time student notification with read receipts.
* **`PasswordReset`**: OTP reset record with expiration timestamp.
