const faceDetectionService = require('./FaceDetectionService');
const { faceEmbeddingService, faceMatcherService } = require('./FaceEmbeddingService');
const studentRepo = require('../data/StudentRepository');

class FaceRecognitionModule {
  constructor() {
    this.detectionService = faceDetectionService;
    this.embeddingService = faceEmbeddingService;
    this.matcherService = faceMatcherService;
  }

  async detectAndEmbed(imageB64) {
    const { image, metadata } = await this.detectionService.decodeAndNormalize(imageB64);
    const evalResult = await this.detectionService.detectFace(image, metadata);

    if (!evalResult.isFace) {
      return [];
    }

    const bbox = [
      Math.round(metadata.width * 0.1),
      Math.round(metadata.height * 0.1),
      Math.round(metadata.width * 0.9),
      Math.round(metadata.height * 0.9),
    ];

    const embedding = this.embeddingService.generate512Embedding(evalResult.lumValues, 160, 160);

    return [
      {
        bbox,
        embedding,
        det_score: parseFloat(evalResult.score.toFixed(4)),
      },
    ];
  }

  async extractSingleEmbedding(imageB64) {
    const faces = await this.detectAndEmbed(imageB64);
    if (!faces || faces.length === 0) {
      return null;
    }
    faces.sort((a, b) => b.det_score - a.det_score);
    return faces[0].embedding;
  }

  async enrollStudentFace(studentId, imageB64) {
    const emb = await this.extractSingleEmbedding(imageB64);
    if (!emb) {
      const err = new Error('No face detected. Please retake with good lighting.');
      err.status = 400;
      throw err;
    }

    await studentRepo.addEmbedding(studentId, emb);
    const student = await studentRepo.findById(studentId, { _id: 0, embeddings: 1 });
    const count = (student && student.embeddings) ? student.embeddings.length : 1;
    return { ok: true, embeddings_count: count };
  }

  async recognizeClassroomFaces(session, imagesB64List, threshold = 0.40) {
    const students = await studentRepo.findByClass(session.semester, session.division, true);

    if (!students || students.length === 0) {
      const err = new Error('No registered students with face data for this class.');
      err.status = 400;
      throw err;
    }

    const matchedIds = new Set();
    const matchDetails = {};
    let totalDetected = 0;

    for (const b64 of imagesB64List) {
      let faces = [];
      try {
        faces = await this.detectAndEmbed(b64);
      } catch (err) {
        console.warn('[FaceRecognitionModule] Detection warning:', err.message);
        continue;
      }

      totalDetected += faces.length;
      for (const face of faces) {
        const matchResult = this.matcherService.matchEmbedding(
          face.embedding,
          students.map((s) => ({
            id: s.id,
            name: s.name,
            embeddings: s.embeddings || [],
          })),
          threshold
        );

        if (matchResult) {
          const [stud, sim] = matchResult;
          if (!matchDetails[stud.id] || sim > matchDetails[stud.id]) {
            matchDetails[stud.id] = sim;
          }
          matchedIds.add(stud.id);
        }
      }
    }

    const attendance = students.map((s) => ({
      student_id: s.id,
      name: s.name,
      usn: s.usn,
      roll_number: s.roll_number,
      status: matchedIds.has(s.id) ? 'present' : 'absent',
      similarity: matchDetails[s.id] ?? null,
    }));

    attendance.sort((a, b) =>
      String(a.roll_number).localeCompare(String(b.roll_number), undefined, { numeric: true })
    );

    return {
      total_faces_detected: totalDetected,
      total_matched: matchedIds.size,
      total_students: students.length,
      attendance,
    };
  }
}

module.exports = new FaceRecognitionModule();
