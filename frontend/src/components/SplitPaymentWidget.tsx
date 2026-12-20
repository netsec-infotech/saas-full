'use client';
import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

export interface SplitPaymentValues {
  useCash: boolean;
  usePayu: boolean;
  useQr: boolean;
  cashAmount: number;
  payuAmount: number;
  qrAmount: number;
  cashVoucher: string;
  qrUtr: string;
  qrConfirmed: boolean;
}

interface SplitPaymentWidgetProps {
  totalPayable: number;
  values: SplitPaymentValues;
  onChange: (next: SplitPaymentValues) => void;
  payuQrString?: string;
  payuTxId?: string;
  payuCheckoutUrl?: string;
  payuVerified?: boolean;
  isCheckingPayU?: boolean;
  onOpenPayuCheckout?: (url: string) => void;
  staffCollector?: string;
  onStaffCollectorChange?: (v: string) => void;
}

export function validateSplitPayment(totalPayable: number, v: SplitPaymentValues, payuVerified: boolean): string | null {
  const activeCount = [v.useCash, v.usePayu, v.useQr].filter(Boolean).length;
  if (activeCount < 2) {
    return 'Please select at least 2 payment methods for Split Payment.';
  }
  const cash = v.useCash ? Number(v.cashAmount || 0) : 0;
  const payu = v.usePayu ? Number(v.payuAmount || 0) : 0;
  const qr = v.useQr ? Number(v.qrAmount || 0) : 0;

  if ((v.useCash && cash <= 0) || (v.usePayu && payu <= 0) || (v.useQr && qr <= 0)) {
    return 'Each selected payment method must have an amount greater than ₹0.';
  }

  const sum = Math.round((cash + payu + qr) * 100) / 100;
  const target = Math.round(totalPayable * 100) / 100;
  if (Math.abs(sum - target) > 0.01) {
    if (sum < target) {
      return `Underpayment: Split total ₹${sum.toFixed(2)} is less than payable ₹${target.toFixed(2)} (short by ₹${(target - sum).toFixed(2)}).`;
    }
    return `Overpayment: Split total ₹${sum.toFixed(2)} exceeds payable ₹${target.toFixed(2)} (excess ₹${(sum - target).toFixed(2)}).`;
  }

  if (v.usePayu && payu > 0 && !payuVerified) {
    return 'Please complete and verify the PayU portion before submitting.';
  }
  if (v.useQr && qr > 0 && !v.qrConfirmed) {
    return 'Please confirm that the Company QR payment portion has been received.';
  }
  return null;
}

export function buildPaymentComponents(v: SplitPaymentValues, payuTxId?: string) {
  const components: { method: string; amount: number; reference?: string; confirmed?: boolean }[] = [];
  if (v.useCash && Number(v.cashAmount) > 0) {
    components.push({ method: 'Cash', amount: Number(v.cashAmount), reference: v.cashVoucher || undefined, confirmed: true });
  }
  if (v.usePayu && Number(v.payuAmount) > 0) {
    components.push({ method: 'PayU', amount: Number(v.payuAmount), reference: payuTxId || undefined, confirmed: true });
  }
  if (v.useQr && Number(v.qrAmount) > 0) {
    components.push({ method: 'Company QR', amount: Number(v.qrAmount), reference: v.qrUtr || undefined, confirmed: v.qrConfirmed });
  }
  return components;
}

export default function SplitPaymentWidget({
  totalPayable,
  values,
  onChange,
  payuQrString,
  payuTxId,
  payuCheckoutUrl,
  payuVerified,
  isCheckingPayU,
  onOpenPayuCheckout,
}: SplitPaymentWidgetProps) {
  const cash = values.useCash ? Number(values.cashAmount || 0) : 0;
  const payu = values.usePayu ? Number(values.payuAmount || 0) : 0;
  const qr = values.useQr ? Number(values.qrAmount || 0) : 0;
  const sum = Math.round((cash + payu + qr) * 100) / 100;
  const target = Math.round(totalPayable * 100) / 100;
  const diff = Math.round((target - sum) * 100) / 100;
  const isBalanced = Math.abs(diff) <= 0.01;
  const activeCount = [values.useCash, values.usePayu, values.useQr].filter(Boolean).length;

  const toggleMethod = (key: 'useCash' | 'usePayu' | 'useQr') => {
    const next = { ...values, [key]: !values[key] };
    if (key === 'useCash' && !next.useCash) next.cashAmount = 0;
    if (key === 'usePayu' && !next.usePayu) next.payuAmount = 0;
    if (key === 'useQr' && !next.useQr) next.qrAmount = 0;
    onChange(next);
  };

  return (
    <div style={{
      background: '#F8FAFC',
      border: '1.5px solid #E2E8F0',
      borderRadius: 12,
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ fontSize: 12.5, fontWeight: 800, color: '#2A195C' }}>
          Split Payment Combination (Select 2 or 3 methods)
        </div>
        <div style={{
          fontSize: 11.5,
          fontWeight: 700,
          padding: '4px 10px',
          borderRadius: 20,
          background: isBalanced && activeCount >= 2 ? '#ECFDF5' : '#FEF2F2',
          color: isBalanced && activeCount >= 2 ? '#059669' : '#DC2626',
          border: `1px solid ${isBalanced && activeCount >= 2 ? '#A7F3D0' : '#FECACA'}`,
        }}>
          {isBalanced
            ? `Matched: ₹${sum.toFixed(2)} / ₹${target.toFixed(2)}`
            : diff > 0
            ? `Remaining: ₹${diff.toFixed(2)}`
            : `Overpaid by: ₹${Math.abs(diff).toFixed(2)}`}
        </div>
      </div>

      {/* Method Checkboxes */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {[
          { key: 'useCash' as const, label: 'Cash' },
          { key: 'usePayu' as const, label: 'Online – PayU' },
          { key: 'useQr' as const, label: 'Online – Company QR' },
        ].map((opt) => (
          <label
            key={opt.key}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              padding: '7px 12px',
              borderRadius: 8,
              border: `1.5px solid ${values[opt.key] ? '#2A195C' : '#CBD5E1'}`,
              background: values[opt.key] ? '#EEF2FF' : '#FFFFFF',
              fontSize: 12.5,
              fontWeight: 700,
              color: values[opt.key] ? '#2A195C' : '#475569',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={values[opt.key]}
              onChange={() => toggleMethod(opt.key)}
              style={{ accentColor: '#2A195C' }}
            />
            {opt.label}
          </label>
        ))}
      </div>

      {activeCount < 2 && (
        <div style={{ fontSize: 12, color: '#DC2626', fontWeight: 600 }}>
          Please select at least 2 payment methods (Cash + PayU, Cash + Company QR, PayU + Company QR, or all 3).
        </div>
      )}

      {/* Amount Inputs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
        {values.useCash && (
          <div style={{ background: '#FFF', padding: 14, borderRadius: 12, border: '1.5px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155' }}>
              Cash Amount (₹) *
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #CBD5E1', fontSize: 13.5, fontWeight: 700, color: '#0F172A', background: '#F8FAFC', outline: 'none' }}
              value={values.cashAmount || ''}
              onChange={(e) => onChange({ ...values, cashAmount: Math.max(0, Number(e.target.value)) })}
              placeholder="0.00"
            />
            <input
              type="text"
              style={{ width: '100%', boxSizing: 'border-box', padding: '8px 11px', borderRadius: 8, border: '1.5px solid #E2E8F0', fontSize: 12, color: '#334155', background: '#FFFFFF', outline: 'none' }}
              value={values.cashVoucher}
              onChange={(e) => onChange({ ...values, cashVoucher: e.target.value })}
              placeholder="Cash Voucher # (Optional)"
            />
          </div>
        )}

        {values.usePayu && (
          <div style={{ background: '#FFF', padding: 14, borderRadius: 12, border: '1.5px solid #BBF7D0', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#047857' }}>
              PayU Amount (₹) *
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #86EFAC', fontSize: 13.5, fontWeight: 700, color: '#0F172A', background: '#F0FDF4', outline: 'none' }}
              value={values.payuAmount || ''}
              onChange={(e) => onChange({ ...values, payuAmount: Math.max(0, Number(e.target.value)) })}
              placeholder="0.00"
            />
            <div style={{ fontSize: 11.5, color: payuVerified ? '#059669' : '#64748B', fontWeight: 600 }}>
              {payuVerified ? '✓ PayU Verified' : (isCheckingPayU ? 'Checking PayU...' : 'Awaiting PayU payment')}
            </div>
          </div>
        )}

        {values.useQr && (
          <div style={{ background: '#FFF', padding: 14, borderRadius: 12, border: '1.5px solid #BFDBFE', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#1D4ED8' }}>
              Company QR Amount (₹) *
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #93C5FD', fontSize: 13.5, fontWeight: 700, color: '#0F172A', background: '#EFF6FF', outline: 'none' }}
              value={values.qrAmount || ''}
              onChange={(e) => onChange({ ...values, qrAmount: Math.max(0, Number(e.target.value)) })}
              placeholder="0.00"
            />
            <input
              type="text"
              style={{ width: '100%', boxSizing: 'border-box', padding: '8px 11px', borderRadius: 8, border: '1.5px solid #E2E8F0', fontSize: 12, color: '#334155', background: '#FFFFFF', outline: 'none' }}
              value={values.qrUtr}
              onChange={(e) => onChange({ ...values, qrUtr: e.target.value })}
              placeholder="UTR / UPI Reference #"
            />
          </div>
        )}
      </div>

      {/* PayU QR / Checkout if PayU portion > 0 */}
      {values.usePayu && payu > 0 && (
        <div style={{
          background: '#FFFFFF',
          border: '1.5px solid #BBF7D0',
          borderRadius: 10,
          padding: 12,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          flexWrap: 'wrap',
        }}>
          <div style={{ background: '#FFF', padding: 6, borderRadius: 8, border: '1px solid #86EFAC' }}>
            {payuQrString ? (
              <QRCodeSVG value={payuQrString} size={110} level="M" />
            ) : (
              <div style={{ width: 110, height: 110, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: '#94A3B8', textAlign: 'center' }}>
                Generating PayU QR...
              </div>
            )}
          </div>
          <div style={{ flex: 1, minWidth: 180 }}>
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#047857' }}>
              PayU Portion: ₹{payu.toFixed(2)}
            </div>
            <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
              Txn ID: {payuTxId || 'GENERATING...'}
            </div>
            {payuVerified ? (
              <div style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: '#059669' }}>
                ✓ PayU Payment Verified
              </div>
            ) : (
              payuCheckoutUrl && onOpenPayuCheckout && (
                <button
                  type="button"
                  onClick={() => onOpenPayuCheckout(payuCheckoutUrl)}
                  style={{
                    marginTop: 8,
                    background: '#2A195C',
                    color: '#FFF',
                    border: 'none',
                    borderRadius: 7,
                    padding: '7px 14px',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Open PayU Checkout (₹{payu.toFixed(2)})
                </button>
              )
            )}
          </div>
        </div>
      )}

      {/* Company QR Display & Manual Confirmation if QR portion > 0 */}
      {values.useQr && qr > 0 && (
        <div style={{
          background: '#FFFFFF',
          border: '1.5px solid #BFDBFE',
          borderRadius: 10,
          padding: 12,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          flexWrap: 'wrap',
        }}>
          <div style={{ padding: 8, borderRadius: 10, border: '1.5px solid #BFDBFE', background: '#FFFFFF', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <QRCodeSVG
              value={`upi://pay?pa=evegah@icici&pn=Evegah%20Mobility&am=${encodeURIComponent(qr.toFixed(2))}&cu=INR&tn=${encodeURIComponent('Evegah Rental Payment')}`}
              size={112}
            />
            <span style={{ fontSize: 10.5, fontWeight: 700, color: '#059669', marginTop: 4 }}>Scan to pay ₹{qr.toFixed(2)} (UPI QR)</span>
          </div>
          <div style={{ flex: 1, minWidth: 180 }}>
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#1D4ED8' }}>
              Company QR Portion: ₹{qr.toFixed(2)}
            </div>
            <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
              Merchant: evegah mobile • A/C: 000305022706 • IFSC: ICIC0000003
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 12, fontWeight: 600, color: '#0F172A', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={values.qrConfirmed}
                onChange={(e) => onChange({ ...values, qrConfirmed: e.target.checked })}
                style={{ width: 15, height: 15, accentColor: '#2A195C' }}
              />
              I confirm ₹{qr.toFixed(2)} has been received via Company QR
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
