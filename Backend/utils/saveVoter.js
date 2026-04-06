// Backend/utils/saveVoter.js
const Voter = require('../models/Voter');
const crypto = require('crypto');
const faceapi = require('face-api.js');
const canvas = require('canvas');
const { Canvas, Image, ImageData } = canvas;

// Patch node environment for face-api
faceapi.env.monkeyPatch({ Canvas, Image, ImageData });

// Example: load face detection models (make sure you have them in ./models)
async function loadModels() {
    await faceapi.nets.ssdMobilenetv1.loadFromDisk('./models'); // face detection
    await faceapi.nets.faceRecognitionNet.loadFromDisk('./models'); // face descriptor
    await faceapi.nets.faceLandmark68Net.loadFromDisk('./models'); // landmarks
}

// Function to detect face and save to MongoDB
async function saveVoter(userData, imagePath) {
    try {
        await loadModels();

        // Load image
        const img = await canvas.loadImage(imagePath);

        // Detect single face and compute descriptor
        const detection = await faceapi.detectSingleFace(img).withFaceLandmarks().withFaceDescriptor();
        if (!detection) {
            throw new Error('No face detected in the image.');
        }

        // Convert Float32Array to normal array for MongoDB
        const faceArray = Array.from(detection.descriptor);

        // Generate SHA256 hash of email for blockchain
        const onchainHash = crypto.createHash('sha256').update(userData.email).digest('hex');

        // Create and save voter
        const voter = new Voter({
            name: userData.name,
            email: userData.email,
            googleId: userData.googleId,
            faceDescriptor: faceArray,
            onchainHash
        });

        await voter.save();
        console.log('Voter saved successfully with face descriptor.');
        return voter;
    } catch (err) {
        console.error('Error saving voter:', err);
        throw err;
    }
}

module.exports = { saveVoter };
