'use client';

import { useState, useMemo, FormEvent } from 'react';
import { CheckCircle2, Smartphone, Share2, Loader2, RotateCcw, MessageCircle } from 'lucide-react';
import type { MissionFieldConfig, CurrentMissionInfo } from '@/lib/missionForm';
import './mission-register.css';

const MISSION_WHATSAPP_GROUP_URL =
  'https://chat.whatsapp.com/ERajj9Mch3m4tZLglLY8fR?s=sw&p=a&iam=2';
const MISSION_WHATSAPP_CHANNEL_URL =
  'https://whatsapp.com/channel/0029VbCzmpDI1rckQvJ5hW2L';

interface Props {
  initialFields: MissionFieldConfig[];
  currentMission: CurrentMissionInfo | null;
}

export default function MissionRegisterClient({ initialFields, currentMission }: Props) {
  const [values, setValues] = useState<Record<string, string | string[]>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{ id: number; fullName: string } | null>(null);

  // Optional M-Pesa STK Push state (for merchandise / mission support)
  const [wantMpesa, setWantMpesa] = useState(false);
  const [mpesaPhone, setMpesaPhone] = useState('');
  const [mpesaAmount, setMpesaAmount] = useState('500');
  const [mpesaLoading, setMpesaLoading] = useState(false);
  const [mpesaMsg, setMpesaMsg] = useState<{ text: string; type: 'success' | 'error' | 'warning' } | null>(null);
  const [mpesaCheckoutId, setMpesaCheckoutId] = useState<string | null>(null);
  const [mpesaStatus, setMpesaStatus] = useState<'none' | 'pending' | 'completed' | 'failed'>('none');

  const isFieldVisible = (field: MissionFieldConfig) => {
    if (!field.conditionalOnKey || !field.conditionalOnValue) return true;
    return String(values[field.conditionalOnKey] ?? '') === field.conditionalOnValue;
  };

  // Group visible fields by section preserving order
  const sections = useMemo(() => {
    const map = new Map<string, MissionFieldConfig[]>();
    for (const f of initialFields) {
      if (f.enabled !== 1) continue;
      if (!map.has(f.section)) map.set(f.section, []);
      map.get(f.section)!.push(f);
    }
    return Array.from(map.entries());
  }, [initialFields]);

  const setFieldValue = (key: string, val: string | string[]) => {
    setValues((prev) => {
      const next = { ...prev, [key]: val };
      if (key === 'phone' && !mpesaPhone && typeof val === 'string') {
        setMpesaPhone(val);
      }
      return next;
    });
  };

  const toggleCheckboxOption = (key: string, option: string) => {
    const current = Array.isArray(values[key]) ? (values[key] as string[]) : [];
    const next = current.includes(option)
      ? current.filter((item) => item !== option)
      : [...current, option];
    setFieldValue(key, next);
  };

  const pollMpesaStatus = (checkoutRequestId: string, registrationId?: number) => {
    let attempts = 0;
    const interval = setInterval(async () => {
      attempts++;
      try {
        const res = await fetch('/api/payments/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ checkoutRequestId }),
        });
        const data = await res.json();
        const payload = data?.data || data;

        if (payload?.ResultCode === '0' || payload?.status === 'completed') {
          clearInterval(interval);
          setMpesaStatus('completed');
          setMpesaLoading(false);
          setMpesaMsg({
            text: 'Payment received! Thank you for supporting the TUMSDA Mission.',
            type: 'success',
          });
          if (registrationId) {
            fetch('/api/mission-registrations', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                id: registrationId,
                paymentStatus: 'completed',
                mpesaCheckoutRequestId: checkoutRequestId,
              }),
            }).catch(() => {});
          }
        } else if (payload?.ResultCode === '1032') {
          clearInterval(interval);
          setMpesaStatus('failed');
          setMpesaLoading(false);
          setMpesaMsg({ text: 'M-Pesa payment was cancelled on your phone.', type: 'error' });
        } else if (payload?.ResultCode && payload?.ResultCode !== '4999' && payload?.ResultCode !== '0') {
          clearInterval(interval);
          setMpesaStatus('failed');
          setMpesaLoading(false);
          setMpesaMsg({
            text: `Payment failed: ${payload.ResultDesc || 'Could not complete transaction.'}`,
            type: 'error',
          });
        }
      } catch {
        // ignore transient polling error
      }

      if (attempts >= 15) {
        clearInterval(interval);
        setMpesaLoading(false);
        setMpesaMsg({
          text: 'Prompt timed out or still pending. If you entered your PIN, it will be recorded shortly.',
          type: 'warning',
        });
      }
    }, 2500);
  };

  const handleStkPush = async (registrationId?: number) => {
    const phoneToUse = (mpesaPhone || String(values.phone || '')).trim();
    const amt = Number(mpesaAmount);
    if (!phoneToUse) {
      setMpesaMsg({ text: 'Please enter an M-Pesa phone number.', type: 'error' });
      return;
    }
    if (!amt || amt < 1) {
      setMpesaMsg({ text: 'Please enter a valid amount (KES 1 or more).', type: 'error' });
      return;
    }

    setMpesaLoading(true);
    setMpesaMsg(null);
    setMpesaStatus('pending');

    try {
      const res = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phoneToUse,
          amount: amt,
          purpose: 'mission_support',
          name: String(values.full_name || '').trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to initiate M-Pesa STK Push.');
      }

      const checkoutId = data?.data?.checkout_request_id || data?.checkout_request_id;
      setMpesaCheckoutId(checkoutId || null);
      setMpesaMsg({
        text: 'STK Push sent! Please enter your M-Pesa PIN on your phone...',
        type: 'success',
      });

      if (registrationId && checkoutId) {
        fetch('/api/mission-registrations', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: registrationId,
            paymentStatus: 'pending',
            paymentAmount: amt,
            mpesaCheckoutRequestId: checkoutId,
          }),
        }).catch(() => {});
      }

      if (checkoutId) {
        pollMpesaStatus(checkoutId, registrationId);
      } else {
        setMpesaLoading(false);
      }
    } catch (err: any) {
      setMpesaStatus('failed');
      setMpesaLoading(false);
      setMpesaMsg({ text: err.message || 'Could not send STK Push.', type: 'error' });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    // Client-side validation for visible required fields
    for (const f of initialFields) {
      if (f.enabled !== 1 || f.required !== 1 || !isFieldVisible(f)) continue;
      const v = values[f.fieldKey];
      const empty = Array.isArray(v) ? v.length === 0 : String(v ?? '').trim() === '';
      if (empty) {
        setError(`Please complete: ${f.label}`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/mission-registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          missionId: currentMission?.id ?? null,
          missionTitle: currentMission?.title ?? null,
          responses: values,
          paymentStatus: mpesaStatus,
          paymentAmount: mpesaCheckoutId ? Number(mpesaAmount) : undefined,
          mpesaCheckoutRequestId: mpesaCheckoutId || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to submit registration.');
      }

      setSubmitted({
        id: data.id,
        fullName: data.fullName || String(values.full_name || 'Friend'),
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleShareWhatsApp = () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    const text = `Register for the upcoming TUMSDA Church Mission here: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleReset = () => {
    setValues({});
    setSubmitted(null);
    setError(null);
    setWantMpesa(false);
    setMpesaMsg(null);
    setMpesaCheckoutId(null);
    setMpesaStatus('none');
  };

  if (submitted) {
    const whatsappGroupUrl = currentMission?.whatsappLink || MISSION_WHATSAPP_GROUP_URL;
    const startStr = (currentMission?.startDate || '2026-12-20').slice(0, 10);
    const endStr = (currentMission?.endDate || '2027-01-02').slice(0, 10);

    const parseLocalDate = (ymd: string) => {
      const [y, m, d] = ymd.split('-').map(Number);
      return new Date(y, (m || 1) - 1, d || 1);
    };
    const formatShort = (d: Date) =>
      d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    const now = new Date();
    const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startDateObj = parseLocalDate(startStr);
    const endDateObj = parseLocalDate(endStr);
    const startMs = startDateObj.getTime();
    const endMs = endDateObj.getTime();

    let countdownHeading = 'Mission Countdown';
    let countdownDays = 0;
    let countdownUnit = 'DAYS';

    if (todayMs < startMs) {
      countdownDays = Math.max(0, Math.round((startMs - todayMs) / 86400000));
      countdownHeading = `${currentMission?.title || 'Mission'} Countdown`;
      countdownUnit = countdownDays === 1 ? 'DAY TO GO' : 'DAYS TO GO';
    } else if (todayMs <= endMs) {
      countdownDays = Math.max(0, Math.round((endMs - todayMs) / 86400000));
      countdownHeading = `${currentMission?.title || 'Mission'} In Progress`;
      countdownUnit = countdownDays === 1 ? 'DAY REMAINING' : 'DAYS REMAINING';
    } else {
      countdownHeading = `${currentMission?.title || 'Mission'} Completed`;
      countdownUnit = 'COMPLETED';
    }

    const digits = String(countdownDays).padStart(2, '0').split('');

    return (
      <div className="mr-page">
        <div className="mr-container">
          <div className="mr-success-card">
            <div className="mr-success-icon">
              <CheckCircle2 size={36} />
            </div>
            <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0b5ed7', margin: '0 0 10px' }}>
              Registration Confirmed!
            </h1>
            <p style={{ fontSize: '1.02rem', fontWeight: 600, color: '#111827', lineHeight: 1.5, margin: '0 0 16px' }}>
              Thank you {submitted.fullName}, you have been registered. Please join the Mission WhatsApp group below.
            </p>

            {/* Flip-Clock Countdown Card */}
            <div className="mr-countdown-card">
              <div className="mr-countdown-label">{countdownHeading}</div>
              <div className="mr-flip-row">
                {digits.map((d, idx) => (
                  <div key={idx} className="mr-flip-digit">
                    {d}
                  </div>
                ))}
              </div>
              <div className="mr-countdown-unit">{countdownUnit}</div>
              <div className="mr-countdown-dates">
                {formatShort(startDateObj)} &ndash; {formatShort(endDateObj)}
              </div>
            </div>

            <a
              href={whatsappGroupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mr-btn-mpesa"
              style={{ textDecoration: 'none', marginBottom: 10 }}
            >
              <MessageCircle size={19} />
              Join Mission WhatsApp Group
            </a>

            <a
              href={MISSION_WHATSAPP_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mr-btn-secondary"
              style={{ textDecoration: 'none', marginBottom: 14, borderColor: '#16a34a', color: '#15803d' }}
            >
              <MessageCircle size={18} />
              Follow the BALAGA MISSION. channel on WhatsApp
            </a>

            {mpesaStatus === 'completed' && (
              <div className="mr-alert mr-alert-success" style={{ textAlign: 'left' }}>
                M-Pesa payment of <strong>KES {mpesaAmount}</strong> confirmed. Thank you!
              </div>
            )}

            <div style={{ display: 'grid', gap: 10, marginTop: 18 }}>
              <button type="button" className="mr-btn-primary" onClick={handleShareWhatsApp}>
                <Share2 size={18} />
                Share Registration Link on WhatsApp
              </button>
              <button type="button" className="mr-btn-secondary" onClick={handleReset}>
                <RotateCcw size={16} />
                Register Another Person
              </button>
            </div>
          </div>
          <p className="mr-footer">TUMSDA Church &bull; Technical University of Mombasa</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mr-page">
      <div className="mr-container">
        <header className="mr-hero">
          <h1>{currentMission?.title ? `${currentMission.title} — Registration` : 'TUMSDA Mission Registration'}</h1>
          <p>
            {currentMission?.themeText
              ? `${currentMission.themeText}${currentMission.themeVerse ? ` (${currentMission.themeVerse})` : ''}`
              : 'Please fill in your details below for accommodation, door-to-door grouping, and logistics.'}
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate>
          {sections.map(([sectionName, fields]) => {
            const visibleFields = fields.filter(isFieldVisible);
            if (visibleFields.length === 0) return null;

            return (
              <section key={sectionName} className="mr-section-card">
                <h2 className="mr-section-title">{sectionName}</h2>

                {visibleFields.map((field) => {
                  const val = values[field.fieldKey];
                  const strVal = typeof val === 'string' ? val : '';

                  return (
                    <div key={field.fieldKey} className="mr-field">
                      <label className="mr-label" htmlFor={`field-${field.fieldKey}`}>
                        {field.label}
                        {field.required === 1 && <span className="mr-required">*</span>}
                      </label>

                      {field.fieldType === 'textarea' && (
                        <textarea
                          id={`field-${field.fieldKey}`}
                          className="mr-textarea"
                          placeholder={field.placeholder || ''}
                          required={field.required === 1}
                          value={strVal}
                          onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
                        />
                      )}

                      {field.fieldType === 'select' && (
                        <select
                          id={`field-${field.fieldKey}`}
                          className="mr-select"
                          required={field.required === 1}
                          value={strVal}
                          onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
                        >
                          <option value="">{field.placeholder || 'Select an option...'}</option>
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      )}

                      {field.fieldType === 'radio' && (
                        <div className="mr-options-grid">
                          {(field.options || []).map((opt) => {
                            const checked = strVal === opt;
                            return (
                              <label
                                key={opt}
                                className={`mr-option-pill ${checked ? 'selected' : ''}`}
                              >
                                <input
                                  type="radio"
                                  name={field.fieldKey}
                                  value={opt}
                                  checked={checked}
                                  onChange={() => setFieldValue(field.fieldKey, opt)}
                                />
                                <span>{opt}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {field.fieldType === 'checkbox' && (
                        <div className="mr-options-grid">
                          {(field.options || []).map((opt) => {
                            const arr = Array.isArray(val) ? val : [];
                            const checked = arr.includes(opt);
                            return (
                              <label
                                key={opt}
                                className={`mr-option-pill ${checked ? 'selected' : ''}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleCheckboxOption(field.fieldKey, opt)}
                                />
                                <span>{opt}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {['text', 'tel', 'email', 'number'].includes(field.fieldType) && (
                        <input
                          id={`field-${field.fieldKey}`}
                          type={field.fieldType}
                          inputMode={
                            field.fieldType === 'tel'
                              ? 'tel'
                              : field.fieldType === 'email'
                                ? 'email'
                                : field.fieldType === 'number'
                                  ? 'numeric'
                                  : 'text'
                          }
                          className="mr-input"
                          placeholder={field.placeholder || ''}
                          required={field.required === 1}
                          value={strVal}
                          onChange={(e) => setFieldValue(field.fieldKey, e.target.value)}
                        />
                      )}

                      {field.helperText && <div className="mr-helper">{field.helperText}</div>}
                    </div>
                  );
                })}
              </section>
            );
          })}

          {/* Optional M-Pesa STK Push for Merchandise / Mission Support */}
          <div className="mr-mpesa-card">
            <div className="mr-mpesa-header">
              <div>
                <div style={{ fontWeight: 700, color: '#14532d', fontSize: '0.98rem' }}>
                  M-Pesa STK Push — Merchandise / Support (Optional)
                </div>
                <div className="mr-till-badge">Till No. 6397269 — Illyne Jill Odira</div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={wantMpesa}
                  onChange={(e) => setWantMpesa(e.target.checked)}
                  style={{ width: 18, height: 18, accentColor: '#16a34a' }}
                />
                Pay now
              </label>
            </div>

            {wantMpesa && (
              <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
                <div className="mr-quick-amounts">
                  {['200', '500', '1000', '2000'].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className={`mr-amt-btn ${mpesaAmount === amt ? 'active' : ''}`}
                      onClick={() => setMpesaAmount(amt)}
                    >
                      KES {amt}
                    </button>
                  ))}
                </div>
                <input
                  type="tel"
                  inputMode="tel"
                  className="mr-input"
                  placeholder="M-Pesa Phone Number (e.g. 0712345678)"
                  value={mpesaPhone || String(values.phone || '')}
                  onChange={(e) => setMpesaPhone(e.target.value)}
                />
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  className="mr-input"
                  placeholder="Amount (KES)"
                  value={mpesaAmount}
                  onChange={(e) => setMpesaAmount(e.target.value)}
                />
                {mpesaMsg && (
                  <div className={`mr-alert mr-alert-${mpesaMsg.type}`}>{mpesaMsg.text}</div>
                )}
                <button
                  type="button"
                  className="mr-btn-mpesa"
                  disabled={mpesaLoading || mpesaStatus === 'completed'}
                  onClick={() => handleStkPush()}
                >
                  {mpesaLoading ? <Loader2 size={18} className="animate-spin" /> : <Smartphone size={18} />}
                  {mpesaStatus === 'completed'
                    ? 'Payment Confirmed!'
                    : mpesaLoading
                      ? 'Waiting for M-Pesa PIN...'
                      : `Send STK Push (KES ${mpesaAmount || 0})`}
                </button>
              </div>
            )}
          </div>

          {error && <div className="mr-alert mr-alert-error">{error}</div>}

          <button type="submit" className="mr-btn-primary" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                Submitting Registration...
              </>
            ) : (
              'Submit Mission Registration'
            )}
          </button>
        </form>

        <p className="mr-footer">TUMSDA Church &bull; Technical University of Mombasa</p>
      </div>
    </div>
  );
}
