class FaceEmbeddingService {
  generate512Embedding(lumValues, normWidth = 160, normHeight = 160) {
    const dim = 512;
    const embedding = new Float32Array(dim);

    const cellW = Math.floor(normWidth / 4);
    const cellH = Math.floor(normHeight / 4);

    let ptr = 0;
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        let cellSum = 0;
        let cellVar = 0;
        let count = 0;

        for (let y = gy * cellH; y < (gy + 1) * cellH; y++) {
          for (let x = gx * cellW; x < (gx + 1) * cellW; x++) {
            const val = lumValues[y * normWidth + x];
            cellSum += val;
            count++;
          }
        }
        const cellMean = cellSum / (count || 1);
        for (let y = gy * cellH; y < (gy + 1) * cellH; y++) {
          for (let x = gx * cellW; x < (gx + 1) * cellW; x++) {
            const diff = lumValues[y * normWidth + x] - cellMean;
            cellVar += diff * diff;
          }
        }
        embedding[ptr++] = cellMean / 255.0;
        embedding[ptr++] = Math.sqrt(cellVar / (count || 1)) / 128.0;
      }
    }

    const hProj = new Float32Array(normHeight);
    const vProj = new Float32Array(normWidth);
    for (let y = 0; y < normHeight; y++) {
      for (let x = 0; x < normWidth; x++) {
        const v = lumValues[y * normWidth + x];
        hProj[y] += v;
        vProj[x] += v;
      }
      hProj[y] /= (normWidth * 255.0);
    }
    for (let x = 0; x < normWidth; x++) {
      vProj[x] /= (normHeight * 255.0);
    }

    const hStep = Math.floor(normHeight / 64);
    for (let i = 0; i < 64 && ptr < dim; i++) {
      embedding[ptr++] = hProj[i * hStep] || 0;
    }
    const vStep = Math.floor(normWidth / 64);
    for (let i = 0; i < 64 && ptr < dim; i++) {
      embedding[ptr++] = vProj[i * vStep] || 0;
    }

    for (let u = 0; u < 16 && ptr < dim; u++) {
      for (let v = 0; v < 16 && ptr < dim; v++) {
        let coeff = 0;
        for (let y = 0; y < normHeight; y += 4) {
          for (let x = 0; x < normWidth; x += 4) {
            const val = lumValues[y * normWidth + x] / 255.0;
            coeff += val * Math.cos(((2 * x + 1) * u * Math.PI) / (2 * normWidth)) *
                           Math.cos(((2 * y + 1) * v * Math.PI) / (2 * normHeight));
          }
        }
        embedding[ptr++] = coeff / 1600.0;
      }
    }

    while (ptr < dim) {
      embedding[ptr] = (embedding[ptr % 128] + embedding[(ptr * 3) % 256]) * 0.5;
      ptr++;
    }

    let norm = 0;
    for (let i = 0; i < dim; i++) {
      norm += embedding[i] * embedding[i];
    }
    norm = Math.sqrt(norm) || 1e-8;

    const result = new Array(dim);
    for (let i = 0; i < dim; i++) {
      result[i] = parseFloat((embedding[i] / norm).toFixed(6));
    }
    return result;
  }
}

class FaceMatcherService {
  cosineSimilarity(a, b) {
    if (!a || !b || a.length !== b.length) return 0.0;
    let dot = 0.0, normA = 0.0, normB = 0.0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    const denom = (Math.sqrt(normA) * Math.sqrt(normB)) || 1e-8;
    return dot / denom;
  }

  matchEmbedding(queryEmb, students, threshold = 0.40) {
    let bestStudent = null;
    let bestSim = -1.0;

    for (const s of students) {
      const embeddings = s.embeddings || [];
      for (const emb of embeddings) {
        const sim = this.cosineSimilarity(queryEmb, emb);
        if (sim > bestSim) {
          bestSim = sim;
          bestStudent = s;
        }
      }
    }

    if (bestStudent !== null && bestSim >= threshold) {
      return [bestStudent, parseFloat(bestSim.toFixed(4))];
    }
    return null;
  }
}

module.exports = {
  faceEmbeddingService: new FaceEmbeddingService(),
  faceMatcherService: new FaceMatcherService(),
};
