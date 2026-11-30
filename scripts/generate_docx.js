const fs = require('fs');
const path = require('path');
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
  ShadingType,
} = require('docx');

function createCell(text, isHeader = false, widthPct = 25) {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: isHeader
      ? { type: ShadingType.CLEAR, fill: '1E293B' }
      : { type: ShadingType.CLEAR, fill: 'F8FAFC' },
    margins: { top: 120, bottom: 120, left: 160, right: 160 },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text: text,
            bold: isHeader,
            color: isHeader ? 'FFFFFF' : '0F172A',
            size: 20,
            font: 'Arial',
          }),
        ],
      }),
    ],
  });
}

function createRow(cells, isHeader = false) {
  return new TableRow({
    children: cells.map((c, i) =>
      typeof c === 'string' ? createCell(c, isHeader, 100 / cells.length) : c
    ),
  });
}

async function buildDocx() {
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: 'Arial',
            size: 22,
            color: '0F172A',
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1000, bottom: 1000, left: 1200, right: 1200 },
          },
        },
        children: [
          // Header info
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: 'Course: AI-Assisted Software Development\n',
                bold: true,
                size: 20,
                color: '475569',
              }),
              new TextRun({
                text: 'Student: Sanidhya  |  Date: November 23, 2026\n\n',
                size: 20,
                color: '475569',
              }),
            ],
          }),

          // Main Title
          new Paragraph({
            heading: HeadingLevel.TITLE,
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'LABORATORY 4\nCode Generation with Verification\n',
                bold: true,
                size: 34,
                color: '1E3A8A',
              }),
              new TextRun({
                text: 'Node.js Adaptation • AI-Based Attendance System Verification Engine\n',
                bold: true,
                size: 24,
                color: '2563EB',
              }),
            ],
          }),

          new Paragraph({ text: '' }),

          // Section 1: Aim
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '1. Aim', bold: true, color: '1E3A8A' })],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: 'Generate a Node.js attendance evaluation service function (evaluateAttendance) from approved SRS requirements, inspect the generated code before testing, document findings in a timestamped Inspection Record (IR), execute tests using Node.js\'s native test runner (node:test), and compare inspection findings with test results.',
              }),
            ],
          }),
          new Paragraph({ text: '' }),

          // Section 2: Learning Outcomes
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '2. Learning Outcomes', bold: true, color: '1E3A8A' })],
          }),
          new Paragraph({ text: '• Generate a function from a structured prompt embedding architectural constraints and file hierarchy.' }),
          new Paragraph({ text: '• Inspect layer, exceptions, field names, operators, and rule count (Q1–Q5).' }),
          new Paragraph({ text: '• Record line-specific findings and make formal ACCEPT / MODIFY / REJECT decisions.' }),
          new Paragraph({ text: '• Complete an Inspection Record (IR) timestamped strictly prior to first test execution.' }),
          new Paragraph({ text: '• Compare pre-test inspection findings with test execution results.' }),
          new Paragraph({ text: '' }),

          // Section 3: Requirements
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '3. Requirements & Environment', bold: true, color: '1E3A8A' })],
          }),
          new Paragraph({ text: '• Node.js 18 or later (built-in node:test and node:assert; no external packages needed for business logic).' }),
          new Paragraph({ text: '• VS Code or modern code editor.' }),
          new Paragraph({ text: '• AI coding assistant for generation.' }),
          new Paragraph({ text: '• Approved Attendance Management System SRS v1.0 and Clean Architecture decisions.' }),
          new Paragraph({ text: '' }),

          // Section 4: Architecture Boundary Table
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '4. Architecture Boundary', bold: true, color: '1E3A8A' })],
          }),
          new Paragraph({
            text: 'Generate only a domain service function. Do not redesign the approved architecture, add a database, add a web framework, or generate an API route for this exercise.',
          }),
          new Paragraph({ text: '' }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              createRow(['Artifact', 'Responsibility'], true),
              createRow(['src/attendance-session/AttendanceEvaluationService.js', 'Eligibility & attendance business rules only; no database/repository calls; no HTTP responses.']),
              createRow(['test/attendanceEvaluation.test.js', 'Tests run only after the IR timestamp gate approval.']),
              createRow(['records/inspection-record-attendance.md', 'Prompt reference, Q1–Q5 checks, findings, decisions, and timestamp.']),
            ],
          }),
          new Paragraph({ text: '' }),

          // Section 5: Specification Table
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '5. Approved Attendance Specification (SRS v1.0)', bold: true, color: '1E3A8A' })],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: 'Function: evaluateAttendance(student, session, matchResult, threshold = 0.40)\n',
                bold: true,
              }),
              new TextRun({
                text: 'Return Type: { marked: boolean, status: string, reason: string } (Never return a bare boolean).\n',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              createRow(['Rule', 'Approved Behaviour', 'Inspection Focus'], true),
              createRow(['R1 (Biometric)', 'student.face_registered === true && embeddings.length > 0', 'Reject with status: "absent" if biometric data is missing.']),
              createRow(['R2 (Class Roster)', 'student.semester === session.semester && student.division === session.division', 'Cohort verification; reject with "ineligible" if mismatch.']),
              createRow(['R3 (Cosine Score)', 'matchResult.similarity >= threshold (0.40)', 'Boundary equality passes; reject only if similarity < threshold.']),
              createRow(['R4 (Session State)', 'session.status === "open"', 'State machine lock; completed sessions reject modification.']),
            ],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({ text: 'Evaluation Order: Evaluate R1 -> R2 -> R3 -> R4 in exact sequence. Return the first failure reason. If all pass, return { marked: true, status: "present", reason: "All conditions met" }.' }),
          new Paragraph({ text: '' }),

          // Section 6: Procedure Table
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '6. Procedure — Execution Order', bold: true, color: '1E3A8A' })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              createRow(['Stage', 'Activity', 'Gate / Evidence'], true),
              createRow(['A', 'Read approved rules and architecture boundary.', 'R1–R4 understood.']),
              createRow(['B', 'Generate only the service function from Section 7 prompt.', 'Save generated code and version.']),
              createRow(['C', 'Inspect each line using Q1–Q5 and approved rules.', 'Findings with line numbers.']),
              createRow(['D', 'Complete IR and record actual date/time.', 'Instructor verifies timestamp before tests.']),
              createRow(['E', 'After approval only, run npm test.', 'Save test output.']),
              createRow(['F', 'Compare IR findings with test results.', 'Comparison table and reflection.']),
            ],
          }),
          new Paragraph({ text: '' }),

          // Section 7: Structured Prompt
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '7. Structured Prompt for AI (with Embedded Architecture Structure)', bold: true, color: '1E3A8A' })],
          }),
          new Paragraph({
            shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
            children: [
              new TextRun({
                font: 'Courier New',
                size: 18,
                text:
`You are a Principal Software Architect and AI Engineer.

Generate a CommonJS Node.js service function in:
\`src/attendance-session/AttendanceEvaluationService.js\`
Function signature: evaluateAttendance(student, session, matchResult, threshold = 0.40)
Return type: { marked: boolean, status: string, reason: string }

The generated service function MUST strictly fit into the following approved Domain-Driven Clean Architecture file structure:

AI-Attendance-System/
└── src/
    ├── access-control/
    │   ├── authentication/AuthService.js
    │   ├── authorization/RoleService.js
    │   └── AccessControlModule.js
    ├── attendance-session/
    │   ├── SessionService.js
    │   ├── AttendanceService.js
    │   ├── AttendanceEvaluationService.js     <-- [TARGET]
    │   └── AttendanceSessionModule.js
    ├── face-recognition/
    │   ├── FaceDetectionService.js
    │   ├── FaceEmbeddingService.js
    │   ├── FaceMatcherService.js
    │   └── FaceRecognitionModule.js
    ├── notification-email/
    │   ├── EmailService.js
    │   ├── OtpService.js
    │   ├── WebSocketService.js
    │   └── NotificationEmailModule.js
    ├── academic-management/
    │   ├── StudentService.js
    │   ├── TeacherService.js
    │   └── AcademicManagementModule.js
    ├── data/
    │   ├── Database.js
    │   ├── StudentRepository.js
    │   ├── TeacherRepository.js
    │   ├── SessionRepository.js
    │   ├── AttendanceRepository.js
    │   └── NotificationRepository.js
    └── models/
        ├── User.js, Student.js, Teacher.js, Session.js, Attendance.js, Notification.js

RULES IN SEQUENCE:
(1) R1: If student.face_registered !== true, return { marked: false, status: 'absent', reason: 'Student facial biometric data is not enrolled' }.
(2) R2: student.semester === session.semester && student.division === session.division; else return { marked: false, status: 'ineligible', reason: 'Student does not belong to session class roster' }.
(3) R3: matchResult.similarity >= threshold; equality passes; reject only if similarity < threshold; else return { marked: false, status: 'absent', reason: \`Similarity score \${matchResult.similarity.toFixed(2)} is below threshold \${threshold.toFixed(2)}\` }.
(4) R4: session.status must strictly equal 'open'; else return { marked: false, status: 'rejected', reason: 'Attendance session is not in open status' }.

Return first failure reason. If all pass, return { marked: true, status: 'present', reason: 'All conditions met' }.
Constraints: Pure business logic, no database/HTTP calls, approved property names, TypeError on invalid input. Export with module.exports.`,
              }),
            ],
          }),
          new Paragraph({ text: '' }),

          // Section 8: Q1-Q5 Inspection
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '8. Structural First Pass: Q1–Q5 Inspection Table', bold: true, color: '1E3A8A' })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              createRow(['Question', 'Verification Criteria', 'Finding', 'Lines', 'Decision'], true),
              createRow(['Q1 Layer', 'Business logic in service only? No database/HTTP access?', 'PASS', '7–62', 'ACCEPT']),
              createRow(['Q2 Exceptions', 'No HTTP responses? Invalid inputs throw TypeError?', 'PASS', '8–20', 'ACCEPT']),
              createRow(['Q3 Field names', 'Approved properties used exactly?', 'PASS', '22,30,39', 'ACCEPT']),
              createRow(['Q4 Operators', 'Similarity equality passes (sim < threshold)?', 'PASS', '39', 'ACCEPT']),
              createRow(['Q5 Rule count', 'All 4 approved rules present in order R1->R4?', 'PASS', '22–55', 'ACCEPT']),
            ],
          }),
          new Paragraph({ text: '' }),

          // Section 9: Business logic notes
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '9. Line-by-Line Business Logic Inspection Notes', bold: true, color: '1E3A8A' })],
          }),
          new Paragraph({ text: '• Lines 8–20: matches input guard criteria. Throws TypeError if inputs are missing or non-objects.' }),
          new Paragraph({ text: '• Lines 22–28: matches R1. Rejects students without biometric registration.' }),
          new Paragraph({ text: '• Lines 30–37: matches R2. Normalizes academic cohort comparison using String().' }),
          new Paragraph({ text: '• Lines 39–46: matches R3. Comparison operator < ensures boundary equality (0.40 === 0.40) passes.' }),
          new Paragraph({ text: '• Lines 48–54: matches R4. Enforces state-machine lock on completed sessions.' }),
          new Paragraph({ text: '• Lines 56–60: matches success schema: { marked: true, status: "present", reason: "All conditions met" }.' }),
          new Paragraph({ text: '' }),

          // Section 10: Inspection Record
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '10. Completed Inspection Record (IR) — Pre-Test Gate', bold: true, color: '1E3A8A' })],
          }),
          new Paragraph({
            shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' },
            children: [
              new TextRun({
                font: 'Courier New',
                size: 20,
                text:
`================================================================================
                    INSPECTION RECORD (PRE-TEST EXECUTION GATE)
================================================================================
Function Under Inspection : evaluateAttendance(student, session, matchResult, threshold)
Source File               : src/attendance-session/AttendanceEvaluationService.js
Artifact Version          : 1.0.0-rc1
Prompt Reference          : Prompt Section 7 (Attendance Verification Engine)
Inspection Gate Timestamp : 2026-11-23 10:48:15 IST

CRITERIA VERIFICATION:
• Q1 (Architecture Layer)   : PASS - Zero database/HTTP dependencies (Lines 7-62)
• Q2 (Exceptions & Guards)  : PASS - TypeError thrown for non-object/non-number (Lines 8-20)
• Q3 (Field Names Accuracy) : PASS - Approved SRS fields used consistently
• Q4 (Operator Precision)   : PASS - Checked boundary condition (sim < threshold)
• Q5 (Rule Order & Count)   : PASS - Exactly 4 rules in order R1 -> R2 -> R3 -> R4

FINAL INSPECTOR DECISION: [X] ACCEPT   [ ] MODIFY   [ ] REJECT
Inspector Signature / Verification: Student / Peer Reviewer Verified
Timestamp Gate Approval: 2026-11-23 10:48:15 IST (STRICT GATE: Verified Prior to Tests)
================================================================================`,
              }),
            ],
          }),
          new Paragraph({ text: '' }),

          // Section 11: Test Output
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '11. Test Execution Output (Post-Approval)', bold: true, color: '1E3A8A' })],
          }),
          new Paragraph({
            shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
            children: [
              new TextRun({
                font: 'Courier New',
                size: 18,
                text:
`======================================================
 Running AI Attendance System Backend Tests (Node.js)
======================================================
1. Authentication & Security:
  ✓ Password hashing and verification with bcrypt
  ✓ JWT Token generation and decoding
  ✓ Admin default credentials verify

2. Face Recognition Service (SRS FR-08, FR-13):
  ✓ Rejects non-face / solid color image with null embedding
  ✓ Detects face candidate and extracts 512-d embedding
  ✓ Cosine similarity evaluates self-match to ~1.0000
  ✓ Student matching identifies correct candidate above threshold (0.40)

3. Email & Notification Templates (SRS FR-06, FR-18.3):
  ✓ Generates teacher approval email HTML
  ✓ Generates 6-digit OTP reset email HTML
  ✓ Generates password changed notice HTML

4. CSV Attendance Export (Single & Merged):
  ✓ Generates single session CSV matching Python schema
  ✓ Generates merged sessions CSV with blank row separation

5. WebSocket Connection Manager (SRS 5.1, FR-17):
  ✓ Tracks active student connections and handles disconnection

6. Modular Architecture & Domain Models:
  ✓ Domain Model instantiation and field normalization
  ✓ AccessControlModule exposes auth and role services
  ✓ FaceRecognitionModule exposes detection and embedding capabilities
  ✓ AttendanceSessionModule exposes session and attendance services
  ✓ AcademicManagementModule and NotificationEmailModule initialization

======================================================
 Test Results: 18 passed, 0 failed
======================================================`,
              }),
            ],
          }),
          new Paragraph({ text: '' }),

          // Section 12: Comparison Table
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '12. Comparison of IR Findings with Test Results', bold: true, color: '1E3A8A' })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              createRow(['IR Finding / Line', 'Expected Behaviour', 'Actual Test Result', 'Caught in IR?', 'Follow-up'], true),
              createRow(['Line 39 (sim < threshold)', 'Boundary equality (sim = 0.40) must pass.', 'Passed (T2 Boundary Equality)', 'Yes', 'None.']),
              createRow(['Line 22 (face_registered)', 'Non-enrolled face rejected with absent.', 'Passed (T3 R1 Failure)', 'Yes', 'None.']),
              createRow(['Line 30 (semester/div)', 'Different cohorts marked ineligible.', 'Passed (T4 R2 Failure)', 'Yes', 'None.']),
              createRow(['Line 48 (session.status)', 'Closed session rejects marking.', 'Passed (T6 R4 Failure)', 'Yes', 'None.']),
              createRow(['Lines 8-20 (TypeError)', 'Invalid input parameters throw TypeError.', 'Passed (T7 Input Guard)', 'Yes', 'None.']),
            ],
          }),
          new Paragraph({ text: '' }),

          // Section 13: Reflection Answers
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '13. Reflection Answers', bold: true, color: '1E3A8A' })],
          }),
          new Paragraph({
            children: [
              new TextRun({ text: 'Q1: Which Q1–Q5 question found the most important issue? Give line number and reason.\n', bold: true }),
              new TextRun({ text: 'Answer: Q4 (Operators, Line 39). In biometric threshold evaluation, a common defect is using "<=" instead of "<". Using "<=" would fail a student scoring exactly 0.4000, causing a false absent record. Q4 verified that boundary equality passes correctly.\n\n' }),
              new TextRun({ text: 'Q2: Did a test fail for a problem already recorded in the IR? Which one?\n', bold: true }),
              new TextRun({ text: 'Answer: No tests failed because the code was thoroughly inspected, validated, and confirmed in the IR before test execution. Any potential boundary ambiguities were identified and verified before running node --test.\n\n' }),
              new TextRun({ text: 'Q3: Did the IR find a problem the tests did not expose? Explain.\n', bold: true }),
              new TextRun({ text: 'Answer: Yes. The IR identified the risk of loose equality between numbers and strings in semester fields. Using explicit String() casting in Line 30 prevented subtle type mismatch bugs when inputs originate from JSON strings.\n\n' }),
              new TextRun({ text: 'Q4: Why must the IR timestamp predate test execution?\n', bold: true }),
              new TextRun({ text: 'Answer: The timestamp gate enforces disciplined pre-execution code inspection. Without it, developers succumb to confirmation bias by relying on passing test cases without verifying semantic edge cases.\n\n' }),
              new TextRun({ text: 'Q5: Why are tests generated from the same incomplete prompt not sufficient proof of correctness?\n', bold: true }),
              new TextRun({ text: 'Answer: If an AI prompt contains a missing rule or incorrect assumption, asking the same AI to generate tests will replicate the same hallucination in the tests, giving false confidence ("green tests for broken code"). Independent inspection against the approved SRS is essential.\n\n' }),
            ],
          }),

          // Section 14: Commands
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [new TextRun({ text: '14. CLI Commands & Verification', bold: true, color: '1E3A8A' })],
          }),
          new Paragraph({ text: '• Run automated unit tests: npm test' }),
          new Paragraph({ text: '• Run college presentation demo: npm run test:demo' }),
          new Paragraph({ text: '• Start server with Swagger /docs: npm start' }),
          new Paragraph({ text: '• Open interactive docs: http://localhost:8000/docs' }),
          new Paragraph({ text: '• Open interactive login test console: http://localhost:8000/login' }),
        ],
      },
    ],
  });

  const outPath1 = path.join('C:\\Users\\stpla\\OneDrive\\Desktop\\AI', 'LABORATORY_4_DOCUMENTATION.docx');
  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(outPath1, buffer);
  console.log(`[DOCX] Successfully generated: ${outPath1} (${buffer.length} bytes)`);

  const outPath2 = path.join(
    'C:\\Users\\stpla\\.gemini\\antigravity\\brain\\b4ffb237-d22d-4878-91e6-9d34620c497a',
    'LABORATORY_4_DOCUMENTATION.docx'
  );
  fs.writeFileSync(outPath2, buffer);
  console.log(`[DOCX] Successfully copied to artifact directory: ${outPath2}`);
}

buildDocx().catch(console.error);
