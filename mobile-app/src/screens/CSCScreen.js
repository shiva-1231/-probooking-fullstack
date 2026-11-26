import { useRouter } from 'expo-router';
import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { BASE_URL } from '../constants/config';

export default function CSCScreen({ navigation, onBackToCategories }) {
  const [trackMobile, setTrackMobile] = useState('');
  const [trackedRequests, setTrackedRequests] = useState([]);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [services, setServices] = useState([]);
  const [selectedService, setSelectedService] = useState(null);
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [remarks, setRemarks] = useState('');
  const [documentFile, setDocumentFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const router = useRouter();

  // 1. Fetch active CSC Services dynamically
  useEffect(() => {
    fetch(`${BASE_URL}/api/csc-services/`)
      .then((res) => res.json())
      .then((data) => setServices(data))
      .catch((err) => console.log('Error fetching CSC services:', err));
  }, []);

  // 2. Pick Document (PDF or Image) using Expo Document Picker
  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setDocumentFile(result.assets[0]);
        Alert.alert('Success', `Attached: ${result.assets[0].name}`);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick document');
    }
  };

  const uploadWithXHR = (url, formData) => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      xhr.onload = () => {
        resolve({
          ok: xhr.status >= 200 && xhr.status < 300,
          status: xhr.status,
          responseText: xhr.responseText,
        });
      };
      xhr.onerror = () => reject(new Error('XHR Network Request Failed'));
      xhr.send(formData);
    });
  };

  // 3. Handle Submit with FormData (multipart/form-data)
  const handleSubmit = async () => {
    if (!fullName.trim() || !mobileNumber.trim() || !documentFile?.uri) {
      Alert.alert('Missing Fields', 'Please enter Full Name, Mobile Number, and attach a Document.');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('full_name', fullName.trim());
      formData.append('mobile_number', mobileNumber.trim());

      if (email.trim()) {
        formData.append('email', email.trim());
      }
      if (selectedService) {
        formData.append('selected_service', String(selectedService));
      }
      if (remarks.trim()) {
        formData.append('remarks', remarks.trim());
      }

      const fileName = documentFile.name || documentFile.uri.split('/').pop() || 'document.pdf';
      const fileType = documentFile.mimeType || documentFile.type || 'application/pdf';

      formData.append('document_file', {
        uri: documentFile.uri,
        name: fileName,
        type: fileType,
      });

      const response = await uploadWithXHR(`${BASE_URL}/api/csc-requests/`, formData);

      let data = null;
      try {
        data = JSON.parse(response.responseText);
      } catch {
        data = response.responseText;
      }

      if (response.ok) {
        Alert.alert('Success!', 'Your document request has been submitted successfully.');
        setFullName('');
        setMobileNumber('');
        setEmail('');
        setRemarks('');
        setSelectedService(null);
        setDocumentFile(null);
      } else {
        Alert.alert('Submission Failed', typeof data === 'string' ? data : JSON.stringify(data));
      }
    } catch (error) {
      console.log('FormData Submit Error:', error);
      Alert.alert('Error', error.message || String(error));
    } finally {
      setLoading(false);
    }
  };

  const handleTrackStatus = async () => {
    const cleanMobile = trackMobile.trim();
    if (!cleanMobile) {
      Alert.alert('Mobile Required', 'Apna mobile number daalein.');
      return;
    }

    setTrackingLoading(true);
    try {
      const res = await fetch(
        `${BASE_URL}/api/csc-requests/track/?mobile=${encodeURIComponent(cleanMobile)}`
      );
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('Error', data.error || 'Status fetch nahi ho paya.');
      } else {
        setTrackedRequests(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      Alert.alert('Network Error', 'Server se connect nahi ho pa raha.');
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleDownloadReceipt = async (fileUrl) => {
    if (!fileUrl) {
      Alert.alert('Not Available', 'Receiving receipt abhi upload nahi hui hai.');
      return;
    }
    let fullUrl = fileUrl.startsWith('http')
      ? fileUrl
      : `${BASE_URL}${fileUrl.startsWith('/') ? '' : '/'}${fileUrl}`;

    if (!fileUrl.startsWith('http') && !fileUrl.startsWith('/media/') && !fileUrl.startsWith('media/')) {
      fullUrl = `${BASE_URL}/media/${fileUrl.replace(/^\/+/, '')}`;
    }
    const supported = await Linking.canOpenURL(fullUrl);
    if (supported) {
      await Linking.openURL(fullUrl);
    } else {
      Alert.alert('Receipt Link', fullUrl);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            if (typeof onBackToCategories === 'function') {
              onBackToCategories();
            } else if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/');
            }
          }}
        >
          <Text style={styles.backButtonText}>← Categories</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.title}>CSC Jan Sewa Kendra</Text>
      <Text style={styles.subtitle}>Upload Government Forms & Documents</Text>

      {/* Select Service Dropdown */}
      <Text style={styles.label}>Select Service (Optional):</Text>

      <TouchableOpacity
        style={styles.dropdownButton}
        onPress={() => setDropdownOpen((prev) => !prev)}
      >
        <Text style={styles.dropdownButtonText}>
          {selectedService
            ? (() => {
                const found = services.find((s) => s.id === selectedService);
                return found
                  ? `${found.name} (₹${found.estimated_fee ?? found.price ?? ''})`
                  : '-- Select Service (Optional) --';
              })()
            : '-- Select Service (Optional) --'}
        </Text>
        <Text style={styles.dropdownArrow}>{dropdownOpen ? '▲' : '▼'}</Text>
      </TouchableOpacity>

      {dropdownOpen && (
        <View style={styles.dropdownMenu}>
          <TouchableOpacity
            style={styles.dropdownItem}
            onPress={() => {
              setSelectedService(null);
              setDropdownOpen(false);
            }}
          >
            <Text style={styles.dropdownItemText}>None / General Request</Text>
          </TouchableOpacity>

          {services.map((service) => (
            <TouchableOpacity
              key={service.id}
              style={[
                styles.dropdownItem,
                selectedService === service.id && styles.dropdownItemActive,
              ]}
              onPress={() => {
                setSelectedService(service.id);
                setDropdownOpen(false);
              }}
            >
              <Text style={styles.dropdownItemText}>
                {service.name} (₹{service.estimated_fee ?? service.price ?? ''})
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Input Fields */}
      <Text style={styles.label}>Full Name *</Text>
      <TextInput
        style={styles.input}
        placeholder="Enter your full name"
        value={fullName}
        onChangeText={setFullName}
      />

      <Text style={styles.label}>Mobile Number *</Text>
      <TextInput
        style={styles.input}
        placeholder="Enter 10-digit mobile number"
        keyboardType="phone-pad"
        value={mobileNumber}
        onChangeText={setMobileNumber}
      />

      <Text style={styles.label}>Email Address (Optional)</Text>
      <TextInput
        style={styles.input}
        placeholder="Enter email (optional)"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />

      <Text style={styles.label}>Remarks / Instructions (Optional)</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Write any additional details..."
        multiline
        value={remarks}
        onChangeText={setRemarks}
      />

      {/* Document Picker Button */}
      <TouchableOpacity style={styles.fileButton} onPress={pickDocument}>
        <Text style={styles.fileButtonText}>
          {documentFile ? `📎 ${documentFile.name}` : 'Attach PDF or Image Document'}
        </Text>
      </TouchableOpacity>

      {/* Submit Button */}
      <TouchableOpacity style={styles.submitButton} onPress={handleSubmit} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitButtonText}>Submit Request</Text>
        )}
      </TouchableOpacity>

      {/* Track Status Section */}
      <View style={{ marginTop: 24, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#cbd5e1' }}>
        <Text style={styles.title}>Check Request Status</Text>
        <Text style={styles.label}>Enter Mobile Number:</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter registered mobile number"
          keyboardType="phone-pad"
          value={trackMobile}
          onChangeText={setTrackMobile}
        />

        <TouchableOpacity
          style={styles.submitButton}
          onPress={handleTrackStatus}
          disabled={trackingLoading}
        >
          <Text style={styles.submitButtonText}>
            {trackingLoading ? 'Checking...' : 'Check Status'}
          </Text>
        </TouchableOpacity>

        {trackedRequests.map((item) => {
          const rawStatus = String(item.status || 'pending').toUpperCase();
          const isDone = Boolean(item.is_completed) || rawStatus === 'COMPLETED';
          const isRejected = rawStatus === 'REJECTED';

          const badgeBg = isDone ? '#dcfce7' : isRejected ? '#fee2e2' : '#fef3c7';
          const badgeTextColor = isDone ? '#15803d' : isRejected ? '#b91c1c' : '#b45309';
          const badgeLabel = isDone ? 'COMPLETED' : rawStatus;

          return (
            <View
              key={item.id}
              style={{
                backgroundColor: '#fff',
                padding: 12,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: '#e2e8f0',
                marginTop: 10,
              }}
            >
              <Text style={{ fontWeight: 'bold', fontSize: 15, color: '#0f172a' }}>
                {item.service_name} (#{item.id})
              </Text>
              <Text style={{ marginTop: 4, color: '#334155' }}>
                Name: {item.full_name}
              </Text>
              <Text style={{ marginTop: 4, fontWeight: 'bold', color: '#2563eb' }}>
                Status: {rawStatus}
              </Text>

              <View
                style={{
                  marginTop: 6,
                  alignSelf: 'flex-start',
                  paddingVertical: 4,
                  paddingHorizontal: 10,
                  borderRadius: 12,
                  backgroundColor: badgeBg,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: 'bold',
                    color: badgeTextColor,
                  }}
                >
                  {badgeLabel}
                </Text>
              </View>

              {item.created_at ? (
                <Text style={{ marginTop: 6, fontSize: 12, color: '#64748b' }}>
                  Date: {new Date(item.created_at).toLocaleString('en-IN')}
                </Text>
              ) : null}

              {item.remarks ? (
                <Text style={{ marginTop: 4, fontSize: 13, color: isRejected ? '#b91c1c' : '#334155' }}>
                  Remarks: {item.remarks}
                </Text>
              ) : null}

              {item.receiving_file ? (
                <TouchableOpacity
                  style={styles.receiptButton}
                  onPress={() => handleDownloadReceipt(item.receiving_file)}
                >
                  <Text style={styles.receiptButtonText}>
                    Download Receiving Receipt
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  backButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#e2e8f0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  container: { padding: 20, backgroundColor: '#f9f9f9', flexGrow: 1 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1e293b', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#64748b', marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '600', color: '#334155', marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 12, fontSize: 16 },
  textArea: { height: 80, textAlignVertical: 'top' },
  fileButton: { backgroundColor: '#e0f2fe', borderWidth: 1, borderColor: '#7dd3fc', borderStyle: 'dashed', borderRadius: 8, padding: 16, alignItems: 'center', marginTop: 12 },
  fileButtonText: { color: '#0369a1', fontWeight: '600' },
  submitButton: { backgroundColor: '#16a34a', padding: 16, borderRadius: 8, alignItems: 'center', marginTop: 20 },
  submitButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  dropdownButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#fff',
    marginBottom: 8,
  },
  dropdownButtonText: {
    fontSize: 15,
    color: '#1e293b',
    flex: 1,
  },
  dropdownArrow: {
    fontSize: 12,
    color: '#475569',
    marginLeft: 8,
  },
  dropdownMenu: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    backgroundColor: '#fff',
    marginBottom: 14,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dropdownItemActive: {
    backgroundColor: '#e2e8f0',
  },
  dropdownItemText: {
    fontSize: 14,
    color: '#0f172a',
  },
  receiptButton: {
    marginTop: 10,
    backgroundColor: '#16a34a',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  receiptButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 'bold',
  },
});
