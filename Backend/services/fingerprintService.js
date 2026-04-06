const crypto = require('crypto');
const FingerprintJS = require('@fingerprintjs/fingerprintjs');

class FingerprintService {
  constructor() {
    this.fingerprintAgent = null;
  }

  async initialize() {
    try {
      this.fingerprintAgent = await FingerprintJS.load({
        apiKey: process.env.FINGERPRINT_API_KEY || 'demo'
      });
      console.log('Fingerprint service initialized');
    } catch (error) {
      console.error('Fingerprint service initialization failed:', error);
      // Fallback to browser fingerprint simulation
      this.fingerprintAgent = null;
    }
  }

  async generateFingerprint(requestData) {
    try {
      if (this.fingerprintAgent) {
        const result = await this.fingerprintAgent.get();
        return {
          fingerprintId: result.visitorId,
          confidence: result.confidence,
          components: result.components
        };
      }

      // Fallback fingerprint generation based on request data
      const fingerprintData = {
        userAgent: requestData.userAgent,
        ip: requestData.ip,
        screenResolution: requestData.screenResolution,
        timezone: requestData.timezone,
        language: requestData.language,
        platform: requestData.platform,
        hardware: requestData.hardware
      };

      const fingerprintString = JSON.stringify(fingerprintData);
      const fingerprintHash = crypto.createHash('sha256').update(fingerprintString).digest('hex');

      return {
        fingerprintId: fingerprintHash,
        confidence: 0.8,
        components: fingerprintData
      };
    } catch (error) {
      console.error('Fingerprint generation error:', error);
      throw new Error('Fingerprint generation failed: ' + error.message);
    }
  }

  async verifyFingerprint(storedFingerprint, currentFingerprint) {
    try {
      if (!storedFingerprint || !currentFingerprint) {
        return { match: false, reason: 'Missing fingerprint data' };
      }

      // Compare fingerprint IDs
      const idMatch = storedFingerprint.fingerprintId === currentFingerprint.fingerprintId;
      
      // If we have detailed components, do a deeper comparison
      let componentSimilarity = 0;
      if (storedFingerprint.components && currentFingerprint.components) {
        const storedComponents = JSON.stringify(storedFingerprint.components);
        const currentComponents = JSON.stringify(currentFingerprint.components);
        componentSimilarity = this.calculateSimilarity(storedComponents, currentComponents);
      }

      const overallMatch = idMatch && componentSimilarity > 0.7;

      return {
        match: overallMatch,
        idMatch,
        componentSimilarity,
        confidence: overallMatch ? currentFingerprint.confidence : 0
      };
    } catch (error) {
      console.error('Fingerprint verification error:', error);
      throw new Error('Fingerprint verification failed: ' + error.message);
    }
  }

  calculateSimilarity(str1, str2) {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;
    
    if (longer.length === 0) return 1.0;
    
    const editDistance = this.levenshteinDistance(longer, shorter);
    return (longer.length - editDistance) / longer.length;
  }

  levenshteinDistance(str1, str2) {
    const matrix = [];
    
    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }
    
    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }
    
    return matrix[str2.length][str1.length];
  }

  generateFingerprintHash(fingerprintData) {
    const fingerprintString = typeof fingerprintData === 'string' 
      ? fingerprintData 
      : JSON.stringify(fingerprintData);
    return crypto.createHash('sha256').update(fingerprintString).digest('hex');
  }
}

module.exports = new FingerprintService();
