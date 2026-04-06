// services/handBiometricService.js
const crypto = require('crypto');

class HandBiometricService {
  /**
   * Generate a consistent hash from hand descriptor array
   * Useful for blockchain storage/verification
   */
  getHash(descriptor) {
    if (!Array.isArray(descriptor)) {
      throw new Error('Descriptor must be an array');
    }
    return crypto
      .createHash('sha256')
      .update(JSON.stringify(descriptor.sort((a, b) => a - b))) // sort for consistency
      .digest('hex');
  }

  /**
   * Compare two hand descriptors
   * Returns match result + similarity score
   * @param {number[]} newDesc - current captured descriptor
   * @param {number[]} storedDesc - registered descriptor
   * @param {number} [threshold=0.12] - max normalized distance for match
   */
  compare(newDesc, storedDesc, threshold = 0.12) {
    if (!Array.isArray(newDesc) || !Array.isArray(storedDesc)) {
      return { match: false, similarity: 0, distance: Infinity, reason: 'Invalid descriptor format' };
    }

    if (newDesc.length !== storedDesc.length) {
      return { match: false, similarity: 0, distance: Infinity, reason: 'Descriptor length mismatch' };
    }

    let sumSquaredDiff = 0;
    for (let i = 0; i < newDesc.length; i++) {
      sumSquaredDiff += (newDesc[i] - storedDesc[i]) ** 2;
    }

    const distance = Math.sqrt(sumSquaredDiff) / newDesc.length; // normalized Euclidean
    const similarity = 1 - distance; // 0 to 1 (higher = better match)

    return {
      match: distance <= threshold,
      distance,
      similarity,
      reason: distance <= threshold ? 'Match within threshold' : 'Distance exceeds threshold'
    };
  }
}

module.exports = new HandBiometricService();