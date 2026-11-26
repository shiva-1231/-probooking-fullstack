import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE_URL } from '../constants/config';

// Central API Request Helper
async function request(endpoint, { method = 'GET', token = null, body = null } = {}) {
  const headers = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const config = { method, headers };
  if (body) {
    config.body = JSON.stringify(body);
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, config);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMessage =
      data.detail ||
      data.error ||
      (typeof data === 'object' ? Object.values(data).flat().join(', ') : null) ||
      'Server request failed';
    throw new Error(errorMessage);
  }

  return data;
}

// --- AUTH APIs ---
export const loginUser = (username, password) =>
  request('/api/token/', {
    method: 'POST',
    body: { username, password },
  });

export const signupUser = (username, password) =>
  request('/api/signup/', {
    method: 'POST',
    body: { username, password },
  });

// --- SERVICES & SERVICEABILITY APIs ---
export const fetchServices = () => request('/api/services/');

export const checkServiceability = (pincode, category = 'FOOD') =>
  request(
    `/api/check-serviceability/?pincode=${encodeURIComponent(pincode)}&category=${encodeURIComponent(category)}`
  );

// --- ORDERS APIs ---
export const createOrder = (token, orderPayload) => {
  return request('/api/orders/create/', {
    method: 'POST',
    token,
    body: orderPayload,
  }).catch(async (error) => {
    // Agar token invalid ya expired ho, toh token clear kar do aur alert dikhao
    if (error.message && error.message.includes('token not valid')) {
      await AsyncStorage.multiRemove(['userToken', 'userName']);
      Alert.alert('Session Expired', 'Pehle dobara Login karein.');
    }
    throw error;
  });
};

export const fetchMyOrders = (token) =>
  request('/api/orders/', {
    method: 'GET',
    token,
  });

export const cancelOrder = (token, orderId) =>
  request(`/api/orders/${orderId}/cancel/`, {
    method: 'PATCH',
    token,
  });
