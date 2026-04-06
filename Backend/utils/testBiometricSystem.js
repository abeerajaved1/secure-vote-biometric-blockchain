const Voter = require('../models/Voter');
const faceRecognitionService = require('../services/faceRecognitionService');
const fingerprintService = require('../services/fingerprintService');
const blockchainService = require('../services/blockchainService');

const testBiometricSystem = async () => {
  console.log('=== Testing Biometric Authentication System ===\n');

  try {
    // Test 1: Face Recognition Service
    console.log('1. Testing Face Recognition Service...');
    
    // Mock image buffer for testing
    const mockImageBuffer = Buffer.from('mock-image-data');
    
    try {
      const faceResult = await faceRecognitionService.detectFace(mockImageBuffer);
      console.log('✓ Face detection working:', faceResult.success);
      
      if (faceResult.success) {
        console.log('  - Face descriptor length:', faceResult.descriptor.length);
        console.log('  - Confidence score:', faceResult.confidence);
        
        // Test face comparison
        const comparison = await faceRecognitionService.compareFaces(
          faceResult.descriptor, 
          faceResult.descriptor
        );
        console.log('  - Face comparison working:', comparison.match);
        console.log('  - Similarity score:', comparison.similarity);
      }
    } catch (error) {
      console.log('✗ Face recognition error:', error.message);
    }

    // Test 2: Fingerprint Service
    console.log('\n2. Testing Fingerprint Service...');
    
    try {
      const mockRequestData = {
        userAgent: 'Mozilla/5.0 (Test Browser)',
        ip: '127.0.0.1',
        screenResolution: '1920x1080',
        timezone: 'UTC',
        language: 'en-US',
        platform: 'Win32',
        hardware: 'test-hardware'
      };
      
      const fingerprint = await fingerprintService.generateFingerprint(mockRequestData);
      console.log('✓ Fingerprint generation working');
      console.log('  - Fingerprint ID length:', fingerprint.fingerprintId.length);
      console.log('  - Confidence score:', fingerprint.confidence);
      
      // Test fingerprint verification
      const verification = await fingerprintService.verifyFingerprint(
        fingerprint, 
        fingerprint
      );
      console.log('✓ Fingerprint verification working:', verification.match);
      console.log('  - Component similarity:', verification.componentSimilarity);
    } catch (error) {
      console.log('✗ Fingerprint service error:', error.message);
    }

    // Test 3: Blockchain Service
    console.log('\n3. Testing Blockchain Service...');
    
    try {
      const testEmail = 'test@example.com';
      const userAddress = blockchainService.generateUserAddress(testEmail);
      console.log('✓ User address generation working');
      console.log('  - Generated address:', userAddress);
      
      // Test biometric hash storage
      const mockBiometricData = [0.1, 0.2, 0.3, 0.4, 0.5];
      const storageResult = await blockchainService.storeBiometricHash(
        userAddress, 
        mockBiometricData, 
        'face'
      );
      console.log('✓ Blockchain storage working:', storageResult.success);
      console.log('  - Transaction hash:', storageResult.transactionHash);
      
      // Test biometric hash verification
      const verificationResult = await blockchainService.verifyBiometricHash(
        userAddress, 
        mockBiometricData, 
        'face'
      );
      console.log('✓ Blockchain verification working:', verificationResult.success);
      console.log('  - Verification status:', verificationResult.verified);
    } catch (error) {
      console.log('✗ Blockchain service error:', error.message);
    }

    // Test 4: Database Integration
    console.log('\n4. Testing Database Integration...');
    
    try {
      // Check if we can connect to the database
      const voterCount = await Voter.countDocuments();
      console.log('✓ Database connection working');
      console.log('  - Total voters in database:', voterCount);
      
      // Test creating a test voter (if none exists)
      if (voterCount === 0) {
        const testVoter = new Voter({
          name: 'Test User',
          email: 'test@example.com',
          googleId: 'test-google-id',
          emailVerified: true,
          biometricRegistered: false
        });
        await testVoter.save();
        console.log('✓ Test voter created successfully');
      }
    } catch (error) {
      console.log('✗ Database integration error:', error.message);
    }

    console.log('\n=== Biometric System Test Complete ===');
    console.log('\nAPI Endpoints Available:');
    console.log('POST /api/biometric/register-face - Register facial biometrics');
    console.log('POST /api/biometric/register-fingerprint - Register fingerprint biometrics');
    console.log('POST /api/biometric/register-biometrics - Register both biometrics');
    console.log('GET /api/biometric/status/:email - Check biometric registration status');
    console.log('POST /api/auth/biometric/login-face - Login with face recognition');
    console.log('POST /api/auth/biometric/login-fingerprint - Login with fingerprint');
    console.log('POST /api/auth/biometric/login-biometric - Multi-factor biometric login');
    console.log('GET /api/auth/biometric/history/:email - Get login history');

  } catch (error) {
    console.error('Test system error:', error);
  }
};

// Run tests if this file is executed directly
if (require.main === module) {
  testBiometricSystem();
}

module.exports = testBiometricSystem;
