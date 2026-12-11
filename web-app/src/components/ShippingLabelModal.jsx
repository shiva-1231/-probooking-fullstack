import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

export default function ShippingLabelModal({ order, onClose }) {
  const barcodeRef = useRef(null);
  const labelRef = useRef(null);

  const orderCode = `PB-${String(order.id).padStart(5, '0')}`;
  const isCOD = order.payment_method === 'COD' && order.payment_status !== 'PAID';
  const cashToCollect = isCOD ? Number(order.total_amount || 0).toFixed(2) : '0.00';

  useEffect(() => {
    if (barcodeRef.current && order?.id) {
      JsBarcode(barcodeRef.current, orderCode, {
        format: 'CODE128',
        lineColor: '#000000',
        width: 2,
        height: 48,
        displayValue: true,
        fontSize: 14,
        margin: 4,
      });
    }
  }, [order, orderCode]);

  const handlePrint = () => {
    if (!labelRef.current) return;
    const printWindow = window.open('', '_blank', 'width=450,height=650');
    if (!printWindow) {
      alert('Popup block ho gaya hai. Kripya browser mein popup allow karein.');
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Shipping Label - ${orderCode}</title>
          <style>
            * { box-sizing: border-box; font-family: Arial, sans-serif; }
            body { margin: 0; padding: 12px; background: #fff; color: #000; }
            .label-box {
              width: 100%;
              max-width: 380px;
              margin: 0 auto;
              border: 2px solid #000;
              padding: 12px;
            }
            @media print {
              body { padding: 0; }
              .label-box { border: 2px solid #000; max-width: 100%; }
            }
          </style>
        </head>
        <body>
          ${labelRef.current.innerHTML}
          <script>
            window.onload = function() {
              window.print();
              window.onafterprint = function() { window.close(); };
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const formattedDate = order.created_at
    ? new Date(order.created_at).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'N/A';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '16px',
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: '12px',
          maxWidth: '430px',
          width: '100%',
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: '16px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.25)',
        }}
      >
        {/* Top Action Buttons */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
          <button
            onClick={handlePrint}
            style={{
              background: '#16a34a',
              color: '#fff',
              border: 'none',
              padding: '10px 16px',
              borderRadius: '8px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            🖨️ Print Shipping Label
          </button>
          <button
            onClick={onClose}
            style={{
              background: '#e2e8f0',
              color: '#0f172a',
              border: 'none',
              padding: '10px 14px',
              borderRadius: '8px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            ✕ Close
          </button>
        </div>

        {/* Printable Label Area */}
        <div ref={labelRef}>
          <div
            className="label-box"
            style={{
              border: '2px solid #000',
              padding: '12px',
              color: '#000',
              background: '#fff',
              fontSize: '13px',
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '2px solid #000',
                paddingBottom: '8px',
                marginBottom: '8px',
              }}
            >
              <div>
                <div style={{ fontSize: '18px', fontWeight: '900', letterSpacing: '0.5px' }}>
                  PROBOOKING
                </div>
                <div style={{ fontSize: '11px' }}>Express Local Delivery</div>
              </div>
              <div style={{ textAlign: 'right', fontSize: '11px' }}>
                <div><strong>Order:</strong> {orderCode}</div>
                <div>{formattedDate}</div>
              </div>
            </div>

            {/* Barcode Section */}
            <div
              style={{
                textAlign: 'center',
                borderBottom: '1px dashed #000',
                paddingBottom: '6px',
                marginBottom: '8px',
              }}
            >
              <svg ref={barcodeRef} style={{ maxWidth: '100%' }} />
            </div>

            {/* COD / Prepaid Highlight Box */}
            <div
              style={{
                border: '2px solid #000',
                background: isCOD ? '#000' : '#f1f5f9',
                color: isCOD ? '#fff' : '#000',
                padding: '8px',
                textAlign: 'center',
                marginBottom: '10px',
              }}
            >
              <div style={{ fontSize: '14px', fontWeight: '900', letterSpacing: '0.5px' }}>
                {isCOD ? 'COD — CASH ON DELIVERY' : 'PREPAID — ALREADY PAID'}
              </div>
              <div style={{ fontSize: '16px', fontWeight: '900', marginTop: '2px' }}>
                {isCOD ? `COLLECT CASH: ₹${cashToCollect}` : 'DO NOT COLLECT CASH (₹0.00)'}
              </div>
            </div>

            {/* Customer Shipping Address */}
            <div style={{ borderBottom: '1px solid #000', paddingBottom: '8px', marginBottom: '8px' }}>
              <div style={{ fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase' }}>
                Deliver To:
              </div>
              <div style={{ fontSize: '14px', fontWeight: 'bold', marginTop: '2px' }}>
                {order.customer_username || 'Customer'}
              </div>
              <div style={{ marginTop: '2px' }}>{order.delivery_address}</div>
              <div style={{ marginTop: '4px', display: 'flex', justifyContent: 'space-between' }}>
                <span><strong>Pincode:</strong> {order.pincode || 'N/A'}</span>
                <span><strong>Ph:</strong> {order.phone_number}</span>
              </div>
              {order.preferred_slot && (
                <div style={{ marginTop: '3px', fontSize: '12px' }}>
                  <strong>Slot:</strong> {order.preferred_slot}
                </div>
              )}
              {order.instructions && (
                <div style={{ marginTop: '3px', fontSize: '12px' }}>
                  <strong>Note:</strong> {order.instructions}
                </div>
              )}
            </div>

            {/* Product / Items Table */}
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #000' }}>
                  <th style={{ textAlign: 'left', padding: '4px 0' }}>Item</th>
                  <th style={{ textAlign: 'center', padding: '4px 0' }}>Qty</th>
                  <th style={{ textAlign: 'right', padding: '4px 0' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {(order.items || []).map((item, idx) => (
                  <tr key={item.id || idx} style={{ borderBottom: '1px dotted #999' }}>
                    <td style={{ padding: '4px 0' }}>{item.service_name}</td>
                    <td style={{ textAlign: 'center', padding: '4px 0' }}>{item.quantity}</td>
                    <td style={{ textAlign: 'right', padding: '4px 0' }}>
                      ₹{(Number(item.price) * Number(item.quantity)).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals */}
            <div style={{ marginTop: '8px', borderTop: '1px solid #000', paddingTop: '6px', fontSize: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Delivery Fee:</span>
                <span>₹{Number(order.delivery_fee || 0).toFixed(2)}</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '14px',
                  fontWeight: '900',
                  marginTop: '4px',
                }}
              >
                <span>GRAND TOTAL:</span>
                <span>₹{Number(order.total_amount || 0).toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
