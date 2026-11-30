/**
 * CSV Generation Utility for single and merged attendance sessions.
 * Follows the exact format required by the Python backend and SRS.
 */

function escapeCsvField(field) {
  if (field === null || field === undefined) return '';
  const str = String(field);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function writeCsvRow(fields) {
  return fields.map(escapeCsvField).join(',') + '\r\n';
}

function formatSessionsCsv(sessions, rowsBySession, studentsMap) {
  let output = '';

  sessions.forEach((sess, i) => {
    if (i > 0) {
      output += '\r\n'; // blank separator between sessions
    }

    // Metadata header + values
    output += writeCsvRow(['Course Name', 'Course Code', 'Date', 'Time From-To', 'Semester', 'Division']);
    output += writeCsvRow([
      sess.lecture || '',
      sess.course_code || '',
      sess.date || '',
      `${sess.time_from || ''}-${sess.time_to || ''}`,
      sess.semester || '',
      sess.division || '',
    ]);
    output += '\r\n'; // blank line between metadata and roster

    const rows = rowsBySession[sess.id] || [];
    const rowsSorted = [...rows].sort((a, b) => {
      const rollA = (studentsMap[a.student_id] && studentsMap[a.student_id].roll_number) || '';
      const rollB = (studentsMap[b.student_id] && studentsMap[b.student_id].roll_number) || '';
      return String(rollA).localeCompare(String(rollB), undefined, { numeric: true });
    });

    const presentRolls = rowsSorted
      .filter((r) => r.status === 'present')
      .map((r) => (studentsMap[r.student_id] && studentsMap[r.student_id].roll_number) || '');

    const absentRolls = rowsSorted
      .filter((r) => r.status === 'absent')
      .map((r) => (studentsMap[r.student_id] && studentsMap[r.student_id].roll_number) || '');

    output += writeCsvRow(['Status', 'Roll Numbers']);
    output += writeCsvRow(['Present', presentRolls.join(' ,')]);
    output += writeCsvRow(['Absent', absentRolls.join(' ,')]);
  });

  return output;
}

module.exports = {
  formatSessionsCsv,
  escapeCsvField,
  writeCsvRow,
};
