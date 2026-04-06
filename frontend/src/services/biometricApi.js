// src/services/biometricApi.js
const BASE_URL = 'http://localhost:5000/api/biometric';

const getHeaders = () => ({
  'Content-Type': 'application/json',
  // If you later add JWT or other auth headers, put them here
});

export const registerHand = async (email, handDescriptor) => {
  try {
    const response = await fetch(`${BASE_URL}/register-hand`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({
        email,
        handDescriptor,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || `Server responded with ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Hand registration API error:', error);
    throw error;
  }
};

export const verifyHand = async (email, handDescriptor) => {
  try {
    const response = await fetch(`${BASE_URL}/verify-hand`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({
        email,
        handDescriptor,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || `Server responded with ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Hand verification API error:', error);
    throw error;
  }
};

export const getBiometricStatus = async (email) => {
  try {
    const response = await fetch(`${BASE_URL}/status/${email}`, {
      method: 'GET',
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error(`Status check failed: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Biometric status API error:', error);
    throw error;
  }
};