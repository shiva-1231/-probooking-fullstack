import React, { useState, useEffect } from 'react';
import { BASE_URL } from '../config';

export default function CSCScreen({ token, onRequireLogin }) {
  const [services, setServices] = useState([]);
  const [selectedService, setSelectedService] = useState(null);
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [remarks, setRemarks] = useState('');
  const [documentFile, setDocumentFile] = useState(null);
  const [loading, setLoading] = useState(false);

  // Status tracking states
  const [trackMobile, setTrackMobile] = useState('');
  const [trackedRequests, setTrackedRequests] = useState([]);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackError, setTrackError] = useState('');

  // Token prop ya localStorage se uthayein
  const getAuthToken = () =>
    token ||
    localStorage.getItem('access_token') ||
    localStorage.getItem('access') ||
    localStorage.getItem('token');

  const isLoggedIn = Boolean(getAuthToken());

  useEffect(() => {
    fetch(`${BASE_URL}/api/csc-services/`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setServices(data);
      })
      .catch((err) => console.log('Error fetching CSC services:', err));
  }, []);

  const resolveFileUrl = (fileUrl) => {
    if (!fileUrl) return null;
    if (fileUrl.startsWith('http://') || fileUrl.startsWith('https://')) {
      return fileUrl;
    }
    return `${BASE_URL}${fileUrl.startsWith('/') ? '' : '/'}${fileUrl}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const authToken = getAuthToken();
    if (!authToken) {
      alert('Document upload karne ke liye pehle Login karna zaroori hai.');
      if (onRequireLogin) onRequireLogin();
      return;
    }

    if (!fullName.trim() || !mobileNumber.trim() || !documentFile) {
      alert('Please fill Full Name, Mobile Number, and attach a Document.');
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('full_name', fullName.trim());
    formData.append('mobile_number', mobileNumber.trim());
    if (email.trim()) formData.append('email', email.trim());
    if (selectedService) formData.append('selected_service', String(selectedService));
    if (remarks.trim()) formData.append('remarks', remarks.trim());
    formData.append('document_file', documentFile, documentFile.name);

    try {
      const response = await fetch(`${BASE_URL}/api/csc-requests/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
        body: formData,
      });

      if (response.status === 401) {
        alert('Aapka session expire ho gaya hai. Kripya dobara Login karein.');
        if (onRequireLogin) onRequireLogin();
        return;
      }

      if (response.ok) {
        alert('Success! Your document request has been submitted.');
        setFullName('');
        setMobileNumber('');
        setEmail('');
        setRemarks('');
        setSelectedService(null);
        setDocumentFile(null);
        e.target.reset();
      } else {
        const errData = await response.json().catch(() => ({}));
        alert('Submission Failed: ' + JSON.stringify(errData));
      }
    } catch (error) {
      alert('Network Error: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTrackStatus = async (e) => {
    e.preventDefault();

    const authToken = getAuthToken();
    if (!authToken) {
      setTrackError('Request status check karne ke liye pehle Login karein.');
      if (onRequireLogin) onRequireLogin();
      return;
    }

    const cleanMobile = trackMobile.trim();
    if (!cleanMobile) {
      setTrackError('Please enter a mobile number to check status.');
      return;
    }

    setTrackingLoading(true);
    setTrackError('');
    try {
      const response = await fetch(
        `${BASE_URL}/api/csc-requests/track/?mobile_number=${encodeURIComponent(cleanMobile)}`,
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );

      if (response.status === 401) {
        setTrackError('Session expire ho gaya hai. Kripya dobara Login karein.');
        setTrackedRequests([]);
        if (onRequireLogin) onRequireLogin();
        return;
      }

      const data = await response.json().catch(() => []);
      if (!response.ok) {
        setTrackError(data.error || data.detail || 'Could not fetch status.');
        setTrackedRequests([]);
      } else {
        setTrackedRequests(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      setTrackError('Network Error: ' + err.message);
    } finally {
      setTrackingLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '680px', margin: '30px auto', padding: '0 16px 40px' }}>
      {/* Login Warning Banner */}
      {!isLoggedIn && (
        <div
          style={{
            background: '#fef3c7',
            border: '1px solid #f59e0b',
            color: '#92400e',
            padding: '12px 16px',
            borderRadius: '10px',
            marginBottom: '16px',
            fontWeight: '600',
            fontSize: '14px',
          }}
        >
          🔒 Document upload ya status check karne ke liye pehle apna account Login karein.
        </div>
      )}

      {/* Submit Form Card */}
      <div
        style={{
          background: '#fff',
          padding: '24px',
          borderRadius: '12px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
        }}
      >
        <h2 style={{ fontSize: '24px', fontWeight: 'bold', color: '#1e293b', marginBottom: '6px' }}>
          CSC Jan Sewa Kendra
        </h2>
        <p style={{ color: '#64748b', marginBottom: '20px' }}>
          Upload Government Forms &amp; Documents for Remote Processing
        </p>

        <form onSubmit={handleSubmit}>
          {/* Service Selection Filter Chips */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontWeight: '600', marginBottom: '8px', color: '#334155' }}>
              Select Service (Optional):
            </label>
            <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '6px' }}>
              {services.map((service) => (
                <button
                  type="button"
                  key={service.id}
                  onClick={() =>
                    setSelectedService(selectedService === service.id ? null : service.id)
                  }
                  style={{
                    background: selectedService === service.id ? '#2563eb' : '#f1f5f9',
                    color: selectedService === service.id ? '#fff' : '#334155',
                    padding: '8px 14px',
                    borderRadius: '20px',
                    border: '1px solid #cbd5e1',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    fontWeight: '500',
                  }}
                >
                  {service.name} (₹{service.estimated_fee})
                </button>
              ))}
            </div>
          </div>

          {/* Full Name */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontWeight: '600', marginBottom: '6px', color: '#334155' }}>
              Full Name *
            </label>
            <input
              type="text"
              placeholder="Enter your full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }}
            />
          </div>

          {/* Mobile Number */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontWeight: '600', marginBottom: '6px', color: '#334155' }}>
              Mobile Number *
            </label>
            <input
              type="tel"
              placeholder="Enter 10-digit mobile number"
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              required
              style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }}
            />
          </div>

          {/* Email (Optional) */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontWeight: '600', marginBottom: '6px', color: '#334155' }}>
              Email Address (Optional)
            </label>
            <input
              type="email"
              placeholder="Enter email (optional)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }}
            />
          </div>

          {/* Remarks (Optional Free Text) */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontWeight: '600', marginBottom: '6px', color: '#334155' }}>
              Remarks / Instructions (Optional)
            </label>
            <textarea
              placeholder="Write any additional details or instructions..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={3}
              style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px', resize: 'vertical' }}
            />
          </div>

          {/* Document File Upload Input */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontWeight: '600', marginBottom: '6px', color: '#334155' }}>
              Attach PDF or Image Document *
            </label>
            <input
              type="file"
              accept=".pdf,image/*"
              onChange={(e) => setDocumentFile(e.target.files?.[0] || null)}
              required
              style={{ width: '100%', padding: '10px', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1' }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              background: '#16a34a',
              color: '#fff',
              padding: '14px',
              borderRadius: '8px',
              border: 'none',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            {loading ? 'Submitting Request...' : 'Submit Document Request'}
          </button>
        </form>
      </div>

      {/* Track Request Status Card */}
      <div
        style={{
          marginTop: '24px',
          background: '#fff',
          padding: '24px',
          borderRadius: '12px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
        }}
      >
        <h3 style={{ fontSize: '20px', fontWeight: 'bold', color: '#1e293b', marginBottom: '12px' }}>
          Check Request Status
        </h3>

        <form onSubmit={handleTrackStatus} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <input
            type="tel"
            placeholder="Enter Mobile Number"
            value={trackMobile}
            onChange={(e) => setTrackMobile(e.target.value)}
            style={{
              flex: '1 1 220px',
              padding: '10px 12px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              fontSize: '15px',
            }}
          />
          <button
            type="submit"
            disabled={trackingLoading}
            style={{
              background: '#2563eb',
              color: '#fff',
              padding: '10px 18px',
              borderRadius: '8px',
              border: 'none',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            {trackingLoading ? 'Checking...' : 'Check Status'}
          </button>
        </form>

        {trackError ? (
          <p style={{ marginTop: '12px', color: '#dc2626', fontWeight: '600' }}>{trackError}</p>
        ) : null}

        {trackedRequests.length > 0 && (
          <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {trackedRequests.map((item) => {
              const isDone =
                Boolean(item.is_completed) ||
                String(item.status || '').toLowerCase() === 'completed';
              const receiptUrl = resolveFileUrl(item.receiving_file);

              return (
                <div
                  key={item.id}
                  style={{
                    background: '#fff',
                    padding: '14px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <div style={{ fontWeight: 'bold', fontSize: '15px', color: '#0f172a' }}>
                    {item.service_name || 'CSC Service'} (#{item.id})
                  </div>
                  <div style={{ marginTop: '4px', color: '#334155' }}>
                    Name: {item.full_name}
                  </div>
                  <div style={{ marginTop: '6px', fontWeight: 'bold', color: '#2563eb' }}>
                    Status: {String(item.status || 'pending').toUpperCase()}
                  </div>
                  <div
                    style={{
                      marginTop: '6px',
                      display: 'inline-block',
                      padding: '4px 10px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: 'bold',
                      background: isDone ? '#dcfce7' : '#fef3c7',
                      color: isDone ? '#15803d' : '#b45309',
                    }}
                  >
                    {isDone ? 'COMPLETED' : String(item.status || 'PENDING').toUpperCase()}
                  </div>

                  {item.created_at ? (
                    <div style={{ marginTop: '8px', fontSize: '12px', color: '#64748b' }}>
                      Date: {new Date(item.created_at).toLocaleString('en-IN')}
                    </div>
                  ) : null}

                  {item.remarks ? (
                    <div style={{ marginTop: '4px', fontSize: '13px', color: '#334155' }}>
                      Remarks: {item.remarks}
                    </div>
                  ) : null}

                  {receiptUrl ? (
                    <a
                      href={receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-block',
                        marginTop: '10px',
                        background: '#16a34a',
                        color: '#fff',
                        padding: '8px 14px',
                        borderRadius: '8px',
                        textDecoration: 'none',
                        fontWeight: '700',
                        fontSize: '13px',
                      }}
                    >
                      Download Receiving Receipt
                    </a>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
