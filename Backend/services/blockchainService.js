const { ethers } = require('ethers');
const crypto = require('crypto');

const CONTRACT_ABI = [
  "function storeBiometricHash(address user, string calldata hash, uint8 biometricType) external",
  "function verifyBiometricHash(address user, string calldata hash, uint8 biometricType) external view returns (bool)",
  "function getBiometricHash(address user, uint8 biometricType) external view returns (string memory)"
];

class BlockchainService {
  constructor() {
    this.provider = null;
    this.wallet = null;
    this.contract = null;
    this.isInitialized = false;
  }

  async initialize() {
    try {
      const providerUrl = process.env.BLOCKCHAIN_PROVIDER_URL || 'https://rpc-amoy.polygon.technology/';
      const privateKey = process.env.BLOCKCHAIN_PRIVATE_KEY;
      const contractAddress = process.env.BIOMETRIC_CONTRACT_ADDRESS;

      if (!privateKey || !contractAddress) {
        console.warn('⚠️ BLOCKCHAIN_PRIVATE_KEY or BIOMETRIC_CONTRACT_ADDRESS missing → mock mode');
        this.isInitialized = false;
        return;
      }

      // ────────────────────────────────────────────────
      // Explicitly configure provider for Polygon Amoy (NO ENS)
      // ────────────────────────────────────────────────
      this.provider = new ethers.JsonRpcProvider(providerUrl, {
        chainId: 80002,                // Polygon Amoy chain ID
        name: "matic-amoy",
        ensAddress: null               // ← CRITICAL: Disable ENS completely
      }, {
        pollingInterval: 15000,
        staticNetwork: true            // Prevent unnecessary network re-checks
      });

      this.wallet = new ethers.Wallet(privateKey, this.provider);

      // Validate contract address format early
      if (!ethers.isAddress(contractAddress)) {
        throw new Error(`Invalid contract address: ${contractAddress}`);
      }

      this.contract = new ethers.Contract(
        contractAddress,
        CONTRACT_ABI,
        this.wallet
      );

      // Quick health check (no ENS calls)
      const [network, balance, code] = await Promise.all([
        this.provider.getNetwork(),
        this.provider.getBalance(this.wallet.address),
        this.provider.getCode(contractAddress)
      ]);

      if (code === '0x') {
        throw new Error(`No contract deployed at ${contractAddress}`);
      }

      if (network.chainId !== 80002n) {
        console.warn(`Warning: Connected to chainId ${network.chainId}, expected 80002 (Amoy)`);
      }

      console.log('✅ BlockchainService initialized (real mode, ENS disabled)');
      console.log(`   Network: ${network.name} (chainId ${network.chainId})`);
      console.log(`   Signer:   ${this.wallet.address}`);
      console.log(`   Balance:  ${ethers.formatEther(balance)} POL`);
      console.log(`   Contract: ${contractAddress}`);

      this.isInitialized = true;

    } catch (err) {
      console.error('❌ Blockchain init failed:', err.message || err);
      console.warn('→ Falling back to mock mode');
      this.isInitialized = false;
    }
  }

  // ────────────────────────────────────────────────
  // Hashing – deterministic, quantized, sorted
  // ────────────────────────────────────────────────
  generateBiometricHash(biometricData) {
    let dataString;

    if (Array.isArray(biometricData)) {
      // Quantize to 5 decimal places to handle camera noise
      const quantized = biometricData.map(val => Number(val.toFixed(5)));
      // Sort for consistent order
      const sorted = [...quantized].sort((a, b) => a - b);
      dataString = JSON.stringify(sorted);
    } else if (typeof biometricData === 'string') {
      dataString = biometricData.trim();
    } else if (biometricData && typeof biometricData === 'object') {
      dataString = JSON.stringify(biometricData);
    } else {
      throw new Error('Invalid biometric data for hashing');
    }

    return crypto.createHash('sha256').update(dataString).digest('hex');
  }

  // ────────────────────────────────────────────────
  // Deterministic address (no ENS involvement)
  // ────────────────────────────────────────────────
  generateUserAddress(email) {
    const hash = crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
    const address = '0x' + hash.slice(0, 40);
    // Use ethers to canonicalize (checksum) without ENS
    return ethers.getAddress(address);
  }

  // ────────────────────────────────────────────────
  // Store hash on-chain
  // ────────────────────────────────────────────────
  async storeBiometricHash(userAddress, biometricData, biometricType) {
    if (!this.isInitialized) {
      return this.mockStoreBiometricHash(userAddress, biometricData, biometricType);
    }

    try {
      const hash = this.generateBiometricHash(biometricData);

      console.log(`[store] Sending tx → user: ${userAddress.slice(0,10)}... | type: ${biometricType} | hash: ${hash.slice(0,12)}...`);

      const tx = await this.contract.storeBiometricHash(
        userAddress,
        hash,
        biometricType,
        { gasLimit: 150000 }
      );

      console.log(`[store] Tx sent: ${tx.hash}`);

      const receipt = await tx.wait();

      return {
        success: true,
        transactionHash: tx.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        biometricHash: hash
      };
    } catch (error) {
      console.error('❌ storeBiometricHash failed:', error.shortMessage || error.message);
      throw new Error(`Blockchain storage failed: ${error.message}`);
    }
  }

  // ────────────────────────────────────────────────
  // Verify hash on-chain
  // ────────────────────────────────────────────────
  async verifyBiometricHash(userAddress, biometricData, biometricType) {
    if (!this.isInitialized) {
      return this.mockVerifyBiometricHash(userAddress, biometricData, biometricType);
    }

    try {
      const hash = this.generateBiometricHash(biometricData);

      console.log(`[verify] Checking → user: ${userAddress.slice(0,10)}... | type: ${biometricType} | hash: ${hash.slice(0,12)}...`);

      const isValid = await this.contract.verifyBiometricHash(userAddress, hash, biometricType);

      return {
        success: true,
        verified: isValid,
        biometricHash: hash,
        timestamp: Date.now()
      };
    } catch (error) {
      console.error('❌ verifyBiometricHash failed:', error.shortMessage || error.message);
      throw new Error(`Blockchain verification failed: ${error.message}`);
    }
  }

  // ────────────────────────────────────────────────
  // Get stored hash
  // ────────────────────────────────────────────────
  async getStoredBiometricHash(userAddress, biometricType) {
    if (!this.isInitialized) {
      return this.mockGetStoredBiometricHash(userAddress, biometricType);
    }

    try {
      const storedHash = await this.contract.getBiometricHash(userAddress, biometricType);
      return {
        success: true,
        biometricHash: storedHash,
        exists: storedHash !== '' && storedHash !== '0x'
      };
    } catch (error) {
      console.error('❌ getStoredBiometricHash failed:', error.message);
      throw new Error(`Blockchain retrieval failed: ${error.message}`);
    }
  }

  // ────────────────────────────────────────────────
  // Mock implementations (unchanged, good logging)
  // ────────────────────────────────────────────────
  mockStoreBiometricHash(userAddress, biometricData, biometricType) {
    const hash = this.generateBiometricHash(biometricData);
    const mockTx = '0xmock' + crypto.randomBytes(30).toString('hex');
    console.log(`🧪 MOCK store → ${userAddress.slice(0,8)}... | type ${biometricType} | hash ${hash.slice(0,12)}...`);
    return { success: true, transactionHash: mockTx, blockNumber: 999999, gasUsed: '42000', biometricHash: hash };
  }

  mockVerifyBiometricHash(userAddress, biometricData, biometricType) {
    const hash = this.generateBiometricHash(biometricData);
    console.log(`🧪 MOCK verify → ${userAddress.slice(0,8)}... | type ${biometricType} | hash ${hash.slice(0,12)}...`);
    return { success: true, verified: true, biometricHash: hash, timestamp: Date.now() };
  }

  mockGetStoredBiometricHash(userAddress, biometricType) {
    const fakeHash = '0x' + crypto.randomBytes(32).toString('hex');
    console.log(`🧪 MOCK get → ${userAddress.slice(0,8)}... | type ${biometricType}`);
    return { success: true, biometricHash: fakeHash, exists: true };
  }

  async getTransactionStatus(txHash) {
    if (!this.isInitialized) {
      return { success: true, confirmed: true, blockNumber: 888888 };
    }

    try {
      const receipt = await this.provider.getTransactionReceipt(txHash);
      if (!receipt) return { success: true, confirmed: false, blockNumber: null };
      return {
        success: true,
        confirmed: receipt.status === 1,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString()
      };
    } catch (err) {
      console.error('getTransactionStatus error:', err.message);
      return { success: false, error: err.message };
    }
  }
}

module.exports = new BlockchainService();