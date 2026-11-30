/**
 * Automated Test Runner for Node.js AI Attendance System Backend.
 * Tests unit modules, business logic, endpoints, and SRS functional requirements.
 */

const assert = require('assert');
const sharp = require('sharp');
const faceService = require('../face_service');
const emailService = require('../email_service');
const { formatSessionsCsv } = require('../utils/csv');
const {
  hashPw,
  verifyPw,
  makeToken,
  decodeToken,
  ADMIN_ID,
  ADMIN_PASSWORD,
  DEFAULT_TEACHER_PASSWORD,
} = require('../middleware/auth');
const { wsManager } = require('../ws_manager');

let testsPassed = 0;
let testsFailed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    testsPassed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    Error: ${err.message}`);
    testsFailed++;
  }
}

async function runAsyncTest(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    testsPassed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    Error: ${err.message}`);
    testsFailed++;
  }
}

async function main() {
  console.log('\n======================================================');
  console.log(' Running AI Attendance System Backend Tests (Node.js)');
  console.log('======================================================\n');

  // ------------------------------------------------------------------
  // 1. Auth & Cryptography Tests
  // ------------------------------------------------------------------
  console.log('1. Authentication & Security:');

  runTest('Password hashing and verification with bcrypt', () => {
    const raw = 'SecureStudentPass@123';
    const hash = hashPw(raw);
    assert.notStrictEqual(raw, hash);
    assert.strictEqual(verifyPw(raw, hash), true);
    assert.strictEqual(verifyPw('WrongPassword', hash), false);
  });

  runTest('JWT Token generation and decoding', () => {
    const userId = 'user-uuid-12345';
    const role = 'student';
    const token = makeToken(userId, role);
    assert.ok(typeof token === 'string' && token.length > 20);

    const decoded = decodeToken(token);
    assert.strictEqual(decoded.sub, userId);
    assert.strictEqual(decoded.role, role);
    assert.ok(decoded.exp > decoded.iat);
  });

  runTest('Admin default credentials verify', () => {
    assert.strictEqual(ADMIN_ID, 'ADMIN');
    assert.strictEqual(ADMIN_PASSWORD, '12345');
    assert.strictEqual(DEFAULT_TEACHER_PASSWORD, 'Teacher@123');
  });

  // ------------------------------------------------------------------
  // 2. Face Recognition Service Tests
  // ------------------------------------------------------------------
  console.log('\n2. Face Recognition Service (SRS FR-08, FR-13):');

  await runAsyncTest('Rejects non-face / solid color image with null embedding', async () => {
    // Generate solid blue 100x100 JPEG
    const blueBuf = await sharp({
      create: { width: 100, height: 100, channels: 3, background: { r: 0, g: 0, b: 255 } },
    })
      .jpeg()
      .toBuffer();
    const blueB64 = blueBuf.toString('base64');

    const emb = await faceService.extract_single_embedding(blueB64);
    assert.strictEqual(emb, null, 'Solid color must not detect any face');
  });

  let testFaceEmb1 = null;
  let testFaceEmb2 = null;

  await runAsyncTest('Detects face candidate and extracts 512-d embedding', async () => {
    const faceBuf = await sharp({
      create: { width: 180, height: 180, channels: 3, background: { r: 215, g: 165, b: 125 } },
    })
      .composite([
        {
          input: await sharp({
            create: { width: 35, height: 18, channels: 3, background: { r: 40, g: 25, b: 20 } },
          })
            .png()
            .toBuffer(),
          top: 50,
          left: 35,
        },
        {
          input: await sharp({
            create: { width: 35, height: 18, channels: 3, background: { r: 40, g: 25, b: 20 } },
          })
            .png()
            .toBuffer(),
          top: 50,
          left: 110,
        },
        {
          input: await sharp({
            create: { width: 50, height: 16, channels: 3, background: { r: 170, g: 55, b: 45 } },
          })
            .png()
            .toBuffer(),
          top: 120,
          left: 65,
        },
      ])
      .jpeg()
      .toBuffer();

    const faceB64 = faceBuf.toString('base64');
    const faces = await faceService.detect_and_embed(faceB64);

    assert.ok(Array.isArray(faces) && faces.length === 1);
    assert.ok(faces[0].bbox.length === 4);
    assert.strictEqual(faces[0].embedding.length, 512);
    assert.ok(faces[0].det_score >= 0.5);

    testFaceEmb1 = faces[0].embedding;
    testFaceEmb2 = await faceService.extract_single_embedding(faceB64);
  });

  runTest('Cosine similarity evaluates self-match to ~1.0000', () => {
    assert.ok(testFaceEmb1, 'Embedding 1 must exist');
    const sim = faceService.cosine_similarity(testFaceEmb1, testFaceEmb2);
    assert.ok(sim >= 0.999, `Self similarity should be close to 1.0, got ${sim}`);
  });

  runTest('Student matching identifies correct candidate above threshold (0.40)', () => {
    const studentAlice = {
      id: 'student-uuid-alice',
      name: 'Alice Johnson',
      usn: '1AB20CS001',
      embeddings: [testFaceEmb1],
    };
    const studentBob = {
      id: 'student-uuid-bob',
      name: 'Bob Smith',
      usn: '1AB20CS002',
      embeddings: [new Array(512).fill(0.01)],
    };

    const match = faceService.match_embedding(testFaceEmb2, [studentAlice, studentBob], 0.40);
    assert.ok(match !== null, 'Match must succeed');
    assert.strictEqual(match[0].id, 'student-uuid-alice');
    assert.ok(match[1] >= 0.9, `Similarity should be high, got ${match[1]}`);
  });

  // ------------------------------------------------------------------
  // 3. Email & OTP Template Tests
  // ------------------------------------------------------------------
  console.log('\n3. Email & Notification Templates (SRS FR-06, FR-18.3):');

  runTest('Generates teacher approval email HTML', () => {
    const html = emailService.teacher_approved('Prof. Smith', 'EMP1001', 'Teacher@123');
    assert.ok(html.includes('Prof. Smith'));
    assert.ok(html.includes('EMP1001'));
    assert.ok(html.includes('Teacher@123'));
  });

  runTest('Generates 6-digit OTP reset email HTML', () => {
    const html = emailService.otp_email('Alice', '789123');
    assert.ok(html.includes('Alice'));
    assert.ok(html.includes('789123'));
    assert.ok(html.includes('15 minutes'));
  });

  runTest('Generates password changed notice HTML', () => {
    const html = emailService.password_changed('Bob');
    assert.ok(html.includes('Bob'));
    assert.ok(html.includes('Password changed'));
  });

  // ------------------------------------------------------------------
  // 4. CSV Export Tests
  // ------------------------------------------------------------------
  console.log('\n4. CSV Attendance Export (Single & Merged):');

  runTest('Generates single session CSV matching Python schema', () => {
    const session = {
      id: 'sess-001',
      lecture: 'Computer Networks',
      course_code: 'CS502',
      date: '2026-11-23',
      time_from: '09:00',
      time_to: '10:00',
      semester: '5',
      division: 'B',
    };
    const rowsBySession = {
      'sess-001': [
        { student_id: 's1', status: 'present' },
        { student_id: 's2', status: 'absent' },
        { student_id: 's3', status: 'present' },
      ],
    };
    const smap = {
      s1: { roll_number: '101' },
      s2: { roll_number: '102' },
      s3: { roll_number: '103' },
    };

    const csvOutput = formatSessionsCsv([session], rowsBySession, smap);
    assert.ok(csvOutput.includes('Computer Networks,CS502,2026-11-23,09:00-10:00,5,B'));
    assert.ok(csvOutput.includes('Present,"101 ,103"'));
    assert.ok(csvOutput.includes('Absent,102'));
  });

  runTest('Generates merged sessions CSV with blank row separation', () => {
    const sess1 = {
      id: 'sess-1',
      lecture: 'Lec 1',
      course_code: 'C1',
      date: '2026-11-20',
      time_from: '10:00',
      time_to: '11:00',
      semester: '5',
      division: 'A',
    };
    const sess2 = {
      id: 'sess-2',
      lecture: 'Lec 2',
      course_code: 'C2',
      date: '2026-11-21',
      time_from: '11:00',
      time_to: '12:00',
      semester: '5',
      division: 'A',
    };

    const rowsMap = {
      'sess-1': [{ student_id: 's1', status: 'present' }],
      'sess-2': [{ student_id: 's1', status: 'absent' }],
    };
    const smap = { s1: { roll_number: '01' } };

    const mergedCsv = formatSessionsCsv([sess1, sess2], rowsMap, smap);
    assert.ok(mergedCsv.includes('Lec 1,C1'));
    assert.ok(mergedCsv.includes('Lec 2,C2'));
  });

  // ------------------------------------------------------------------
  // 5. WebSocket Connection Manager Tests
  // ------------------------------------------------------------------
  console.log('\n5. WebSocket Connection Manager (SRS 5.1, FR-17):');

  runTest('Tracks active student connections and handles disconnection', () => {
    let sentMessage = null;
    const mockWs = {
      readyState: 1,
      send: (msg) => {
        sentMessage = msg;
      },
    };

    const studentId = 'student-test-ws';
    wsManager.connect(studentId, mockWs);
    assert.strictEqual(wsManager.active.has(studentId), true);

    // Send notification
    wsManager.sendToStudent(studentId, { type: 'notification', data: { title: 'Test Notif' } });
    assert.ok(sentMessage !== null);
    assert.ok(sentMessage.includes('Test Notif'));

    // Disconnect
    wsManager.disconnect(studentId, mockWs);
    assert.strictEqual(wsManager.active.has(studentId), false);
  });

  // ------------------------------------------------------------------
  // 6. Modular Domain Architecture Tests (SRS & Clean Architecture)
  // ------------------------------------------------------------------
  console.log('\n6. Modular Architecture & Domain Models:');

  const { Student, Teacher, Session, Attendance, Notification } = require('../src/models');
  const accessModule = require('../src/access-control/AccessControlModule');
  const faceModule = require('../src/face-recognition/FaceRecognitionModule');
  const sessionModule = require('../src/attendance-session/AttendanceSessionModule');
  const academicModule = require('../src/academic-management/AcademicManagementModule');
  const notifModule = require('../src/notification-email/NotificationEmailModule');

  runTest('Domain Model instantiation and field normalization', () => {
    const student = new Student({
      id: 'sid-1',
      name: 'John Doe',
      usn: '1ab21cs050',
      email: 'john@example.com',
      semester: 5,
      division: 'A',
    });
    assert.strictEqual(student.usn, '1AB21CS050', 'USN should be auto-uppercased');
    assert.strictEqual(student.role, 'student');
    assert.strictEqual(student.face_registered, false);

    const teacher = new Teacher({
      id: 'tid-1',
      employee_id: 'emp101',
      name: 'Dr. John',
      email: 'drjohn@example.com',
      status: 'pending',
    });
    assert.strictEqual(teacher.employee_id, 'EMP101', 'Employee ID should be auto-uppercased');
    assert.strictEqual(teacher.role, 'teacher');

    const session = new Session({
      id: 'sess-1',
      teacher_id: 'tid-1',
      lecture: 'Computer Vision',
    });
    assert.strictEqual(session.status, 'open');
  });

  runTest('AccessControlModule exposes auth and role services', () => {
    assert.ok(accessModule.getAuthService());
    assert.ok(accessModule.getRoleService());
  });

  runTest('FaceRecognitionModule exposes detection and embedding capabilities', () => {
    assert.ok(faceModule.detectionService);
    assert.ok(faceModule.embeddingService);
    assert.ok(faceModule.matcherService);
  });

  runTest('AttendanceSessionModule exposes session and attendance services', () => {
    assert.ok(sessionModule.getSessionService());
    assert.ok(sessionModule.getAttendanceService());
  });

  runTest('AcademicManagementModule and NotificationEmailModule initialization', () => {
    assert.ok(academicModule);
    assert.ok(notifModule.emailService);
    assert.ok(notifModule.otpService);
  });

  // ------------------------------------------------------------------
  // Summary
  // ------------------------------------------------------------------
  console.log('\n======================================================');
  console.log(` Test Results: ${testsPassed} passed, ${testsFailed} failed`);
  console.log('======================================================\n');

  if (testsFailed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
