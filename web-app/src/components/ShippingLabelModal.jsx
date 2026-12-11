import React, { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';

// 👇 Apni Shop ki details yahan set karein
const SHOP_DETAILS = {
  name: 'PROBOOKING',
  tagline: 'Hotel, Food & Local Services',
  address: 'Main Market, Bilgram, UP - 241301',
  phone: '+91 98765 43210',
  gstin: '', // GST number ho toh yahan likhein, warna khali chhod dein
};

const PRINTER_SIZES = {
  A4: { label: 'Normal A4 Paper', width: '380px', pageCss: 'A4 portrait', bodyPad: '10mm' },
  THERMAL_4X6: { label: '4x6 inch Thermal Label', width: '96mm', pageCss: '4in 6in', bodyPad: '2mm' },
  THERMAL_80MM: { label: '80mm Thermal Receipt', width: '74mm', pageCss: '80mm auto', bodyPad: '2mm' },
};

export default function ShippingLabelModal({ order, onClose }) {
  const barcodeRef = useRef(null);
  const labelRef = useRef(null);
  const [printerSize, setPrinterSize] = useState('A4');

  const orderCode = `PB-${String(order.id).padStart(5, '0')}`;
  const isCOD = order.payment_method === 'COD' && order.payment_status !== 'PAID';
  const cashToCollect = isCOD ? Number(order.total_amount || 0).toFixed(2) : '0.00';

  useEffect(() => {
    if (barcodeRef.current && order?.id) {
      JsBarcode(barcodeRef.current, orderCode, {
        format: 'CODE128',
        lineColor: '#000000',
        width: printerSize === 'THERMAL_80MM' ? 1.5 : 2,
        height: printerSize === 'THERMAL_80MM' ? 38 : 48,
        displayValue: true,
        fontSize: 13,
        margin: 4,
      });
    }
  }, [order, orderCode, printerSize]);

  const handlePrint = () => {
    if (!labelRef.current) return;
    const selected = PRINTER_SIZES[printerSize] || PRINTER_SIZES.A4;

    // Silent hidden iframe — no new tab, no popup blocker
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Shipping Label - ${orderCode}</title>
          <style>
            @page {
              size: ${selected.pageCss};
              margin: 0;
            }
            * {
              box-sizing: border-box;
              font-family: Arial, sans-serif;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            html, body {
              margin: 0;
              padding: ${selected.bodyPad};
              background: #fff;
              color: #000;
            }
            .label-box {
              width: ${selected.width};
              margin: 0 auto;
              border: 2px solid #000;
              padding: ${printerSize === 'THERMAL_80MM' ? '8px' : '12px'};
              font-size: ${printerSize === 'THERMAL_80MM' ? '11px' : '13px'};
              break-inside: avoid;
            }
          </style>
        </head>
        <body>
          ${labelRef.current.innerHTML}
        </body>
      </html>
    `);
    doc.close();

    iframe.contentWindow.focus();
    setTimeout(() => {
      iframe.contentWindow.print();
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 1000);
    }, 150);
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
          maxWidth: '450px',
          width: '100%',
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: '16px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.25)',
        }}
      >
        {/* Top Controls: Printer Size + Print + Close */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'space-between', marginBottom: '12px' }}>
          <select
            value={printerSize}
            onChange={(e) => setPrinterSize(e.target.value)}
            style={{
              padding: '8px 10px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              fontSize: '13px',
              fontWeight: '600',
              flex: '1 1 160px',
            }}
          >
            {Object.entries(PRINTER_SIZES).map(([key, cfg]) => (
              <option key={key} value={key}>
                {cfg.label}
              </option>
            ))}
          </select>

          <button
            onClick={handlePrint}
            style={{
              background: '#16a34a',
              color: '#fff',
              border: 'none',
              padding: '8px 14px',
              borderRadius: '8px',
              fontWeight: 'bold',
              cursor: 'pointer',
              fontSize: '13px',
            }}
          >
            🖨️ Print
          </button>

          <button
            onClick={onClose}
            style={{
              background: '#e2e8f0',
              color: '#0f172a',
              border: 'none',
              padding: '8px 12px',
              borderRadius: '8px',
              fontWeight: 'bold',
              cursor: 'pointer',
              fontSize: '13px',
            }}
          >
            ✕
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
            {/* Shop Header */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                borderBottom: '2px solid #000',
                paddingBottom: '8px',
                marginBottom: '8px',
                gap: '8px',
              }}
            >
              <div>
                <div style={{ fontSize: '18px', fontWeight: '900', letterSpacing: '0.5px' }}>
                  {SHOP_DETAILS.name}
                </div>
                <div style={{ fontSize: '11px' }}>{SHOP_DETAILS.tagline}</div>
                <div style={{ fontSize: '10px', marginTop: '2px' }}>{SHOP_DETAILS.address}</div>
                <div style={{ fontSize: '10px' }}>
                  <strong>Ph:</strong> {SHOP_DETAILS.phone}
                  {SHOP_DETAILS.gstin ? ` | GSTIN: ${SHOP_DETAILS.gstin}` : ''}
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: '11px', whiteSpace: 'nowrap' }}>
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
              <div style={{ fontSize: '13px', fontWeight: '900', letterSpacing: '0.5px' }}>
                {isCOD ? 'COD — CASH ON DELIVERY' : 'PREPAID — ALREADY PAID'}
              </div>
              <div style={{ fontSize: '15px', fontWeight: '900', marginTop: '2px' }}>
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
