'use client';

import { useState, useEffect, useMemo, FormEvent } from 'react';
import ProtectedRoute from '@/components/admin/ProtectedRoute';
import Layout from '@/components/admin/Layout';
import {
  Download,
  Copy,
  Check,
  Plus,
  Trash2,
  Edit3,
  Eye,
  X,
  RefreshCw,
  SlidersHorizontal,
  Users,
  CalendarClock,
} from 'lucide-react';
import type { MissionFieldConfig, MissionFieldType } from '@/lib/missionForm';
import DoorToDoorGroupsTab from '@/components/admin/DoorToDoorGroupsTab';

interface RegistrationRow {
  id: number;
  missionId: number | null;
  missionTitle: string | null;
  fullName: string;
  phone: string;
  email: string | null;
  gender: string | null;
  yearOfStudy: string | null;
  tshirtSize: string | null;
  pledgeAmount: string | null;
  responses: Record<string, unknown>;
  paymentStatus: string;
  paymentAmount: string | null;
  mpesaCheckoutRequestId: string | null;
  mpesaReceiptNumber: string | null;
  createdAt: string;
}

const DEFAULT_SECTIONS = [
  '1. Personal Details',
  '2. Mission Experience',
  '3. Logistics',
  '4. Contribution & Commitment',
];

export default function MissionRegistrationsAdminPage() {
  const [tab, setTab] = useState<'registrations' | 'groups' | 'builder'>('registrations');
  const [registrations, setRegistrations] = useState<RegistrationRow[]>([]);
  const [fields, setFields] = useState<MissionFieldConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [attendanceFilter, setAttendanceFilter] = useState('all');
  const [pledgeFilter, setPledgeFilter] = useState('all');
  const [selectedReg, setSelectedReg] = useState<RegistrationRow | null>(null);

  // Form Builder modal state
  const [editingField, setEditingField] = useState<MissionFieldConfig | null>(null);
  const [showFieldModal, setShowFieldModal] = useState(false);
  const [fbSection, setFbSection] = useState('1. Personal Details');
  const [fbLabel, setFbLabel] = useState('');
  const [fbType, setFbType] = useState<MissionFieldType>('text');
  const [fbOptions, setFbOptions] = useState('');
  const [fbPlaceholder, setFbPlaceholder] = useState('');
  const [fbHelper, setFbHelper] = useState('');
  const [fbRequired, setFbRequired] = useState(false);
  const [fbEnabled, setFbEnabled] = useState(true);
  const [fbSortOrder, setFbSortOrder] = useState(210);
  const [savingField, setSavingField] = useState(false);

  // Mission Countdown Settings modal state
  const [showCountdownModal, setShowCountdownModal] = useState(false);
  const [missionTitle, setMissionTitle] = useState('BALAGA MISSION 26');
  const [missionStart, setMissionStart] = useState('2026-12-20');
  const [missionEnd, setMissionEnd] = useState('2027-01-02');
  const [missionWhatsapp, setMissionWhatsapp] = useState('');
  const [savingCountdown, setSavingCountdown] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [regRes, fieldsRes] = await Promise.all([
        fetch('/api/mission-registrations', { cache: 'no-store' }),
        fetch('/api/mission-form/fields?all=1', { cache: 'no-store' }),
      ]);
      const regData = await regRes.json();
      const fieldsData = await fieldsRes.json();

      if (!regRes.ok) throw new Error(regData.error || 'Failed to load registrations');
      if (!fieldsRes.ok) throw new Error(fieldsData.error || 'Failed to load form fields');

      setRegistrations(regData.registrations || []);
      setFields(fieldsData.fields || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load mission data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredRegistrations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return registrations.filter((r) => {
      if (genderFilter !== 'all' && (r.gender || '').toLowerCase() !== genderFilter) return false;
      if (yearFilter !== 'all' && (r.yearOfStudy || '') !== yearFilter) return false;
      if (attendanceFilter !== 'all') {
        const att = String(r.responses?.attend_mission_dec20 || '');
        if (att !== attendanceFilter) return false;
      }
      if (pledgeFilter !== 'all') {
        const hasPledge = Boolean((r.pledgeAmount || '').trim()) && (r.pledgeAmount || '').trim() !== '0';
        if (pledgeFilter === 'has_pledge' && !hasPledge) return false;
        if (pledgeFilter === 'no_pledge' && hasPledge) return false;
        if (pledgeFilter === 'mpesa_paid' && r.paymentStatus !== 'completed') return false;
      }
      if (!q) return true;
      const hay = [
        r.fullName,
        r.phone,
        r.email || '',
        r.yearOfStudy || '',
        r.missionTitle || '',
        r.pledgeAmount || '',
        String(r.responses?.course || ''),
        String(r.responses?.travel_from || ''),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [registrations, search, genderFilter, yearFilter, attendanceFilter, pledgeFilter]);

  const stats = useMemo(() => {
    const total = registrations.length;
    const male = registrations.filter((r) => r.gender === 'Male').length;
    const female = registrations.filter((r) => r.gender === 'Female').length;
    const firstTimers = registrations.filter((r) => r.responses?.is_first_mission === 'Yes').length;
    const attending = registrations.filter((r) =>
      String(r.responses?.attend_mission_dec20 || '').startsWith('Yes')
    ).length;
    const paid = registrations.filter((r) => r.paymentStatus === 'completed').length;
    const totalPledged = registrations.reduce((sum, r) => {
      const num = Number(String(r.pledgeAmount || '').replace(/[^\d.]/g, ''));
      return Number.isFinite(num) && num > 0 ? sum + num : sum;
    }, 0);
    return { total, male, female, firstTimers, attending, paid, totalPledged };
  }, [registrations]);

  // Group fields by section for both Detail Modal and Form Builder
  const fieldsBySection = useMemo(() => {
    const map = new Map<string, MissionFieldConfig[]>();
    for (const f of fields) {
      if (!map.has(f.section)) map.set(f.section, []);
      map.get(f.section)!.push(f);
    }
    return Array.from(map.entries());
  }, [fields]);

  const copyShareLink = () => {
    const url = `${window.location.origin}/mission-register`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleDeleteRegistration = async (id: number) => {
    if (!confirm('Delete this registration?')) return;
    try {
      const res = await fetch(`/api/mission-registrations?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      setRegistrations((prev) => prev.filter((r) => r.id !== id));
      if (selectedReg?.id === id) setSelectedReg(null);
      setSuccess('Registration deleted.');
    } catch (err: any) {
      setError(err.message || 'Delete failed.');
    }
  };

  const openAddField = () => {
    setEditingField(null);
    setFbSection('1. Personal Details');
    setFbLabel('');
    setFbType('text');
    setFbOptions('');
    setFbPlaceholder('');
    setFbHelper('');
    setFbRequired(false);
    setFbEnabled(true);
    setFbSortOrder((fields[fields.length - 1]?.sortOrder || 200) + 10);
    setShowFieldModal(true);
  };

  const openEditField = (f: MissionFieldConfig) => {
    setEditingField(f);
    setFbSection(f.section);
    setFbLabel(f.label);
    setFbType(f.fieldType);
    setFbOptions((f.options || []).join(', '));
    setFbPlaceholder(f.placeholder || '');
    setFbHelper(f.helperText || '');
    setFbRequired(f.required === 1);
    setFbEnabled(f.enabled === 1);
    setFbSortOrder(f.sortOrder);
    setShowFieldModal(true);
  };

  const handleSaveField = async (e: FormEvent) => {
    e.preventDefault();
    setSavingField(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        ...(editingField?.id ? { id: editingField.id } : {}),
        section: fbSection,
        label: fbLabel,
        fieldType: fbType,
        options: ['select', 'radio', 'checkbox'].includes(fbType) ? fbOptions : null,
        placeholder: fbPlaceholder || null,
        helperText: fbHelper || null,
        required: fbRequired ? 1 : 0,
        enabled: fbEnabled ? 1 : 0,
        sortOrder: Number(fbSortOrder) || 0,
      };

      const res = await fetch('/api/mission-form/fields', {
        method: editingField ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save field');

      setShowFieldModal(false);
      setSuccess(editingField ? `Updated "${fbLabel}"` : `Added "${fbLabel}"`);
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to save field.');
    } finally {
      setSavingField(false);
    }
  };

  const handleToggleEnabled = async (f: MissionFieldConfig) => {
    try {
      const res = await fetch('/api/mission-form/fields', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: f.id, enabled: f.enabled === 1 ? 0 : 1 }),
      });
      if (!res.ok) throw new Error('Failed to update field');
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Toggle failed.');
    }
  };

  const handleDeleteField = async (id?: number) => {
    if (!id || !confirm('Permanently delete this form field?')) return;
    try {
      const res = await fetch(`/api/mission-form/fields?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete field');
      setSuccess('Field deleted.');
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Delete failed.');
    }
  };

  const openCountdownModal = async () => {
    setError('');
    try {
      const res = await fetch('/api/mission-form/settings', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.mission) {
        setMissionTitle(data.mission.title || 'BALAGA MISSION 26');
        setMissionStart((data.mission.startDate || '2026-12-20').slice(0, 10));
        setMissionEnd((data.mission.endDate || '2027-01-02').slice(0, 10));
        setMissionWhatsapp(data.mission.whatsappLink || '');
      }
    } catch {
      // fallback to defaults
    }
    setShowCountdownModal(true);
  };

  const handleSaveCountdown = async (e: FormEvent) => {
    e.preventDefault();
    setSavingCountdown(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/mission-form/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: missionTitle,
          startDate: missionStart,
          endDate: missionEnd,
          whatsappLink: missionWhatsapp,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update mission dates');
      setShowCountdownModal(false);
      setSuccess('Mission countdown dates updated!');
    } catch (err: any) {
      setError(err.message || 'Failed to save countdown settings.');
    } finally {
      setSavingCountdown(false);
    }
  };

  return (
    <ProtectedRoute>
      <Layout title="Mission Registrations">
        {/* Top Action Bar */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className={`btn ${tab === 'registrations' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setTab('registrations')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Users size={16} />
              Registrations ({registrations.length})
            </button>
            <button
              className={`btn ${tab === 'groups' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setTab('groups')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Users size={16} />
              Door-to-Door Groups
            </button>
            <button
              className={`btn ${tab === 'builder' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setTab('builder')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <SlidersHorizontal size={16} />
              Form Fields ({fields.length})
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={openCountdownModal}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <CalendarClock size={15} />
              Countdown Dates
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={copyShareLink}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              {copiedLink ? <Check size={15} /> : <Copy size={15} />}
              {copiedLink ? 'Link Copied!' : 'Copy Registration Link'}
            </button>
            <a
              href="/api/mission-registrations/export"
              className="btn btn-primary btn-sm"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}
            >
              <Download size={15} />
              Download Excel / CSV
            </a>
            <button
              className="btn btn-ghost btn-sm"
              onClick={loadData}
              title="Refresh"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        {error && <div className="alert alert-danger" style={{ marginBottom: 14 }}>{error}</div>}
        {success && <div className="alert alert-success" style={{ marginBottom: 14 }}>{success}</div>}

        {tab === 'registrations' && (
          <>
            {/* Organized Summary Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 18 }}>
              <div className="card" style={{ padding: 14 }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>Total Registered</div>
                <div style={{ fontSize: 24, fontWeight: 700 }}>{stats.total}</div>
              </div>
              <div className="card" style={{ padding: 14 }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>Male / Female</div>
                <div style={{ fontSize: 24, fontWeight: 700 }}>{stats.male} / {stats.female}</div>
              </div>
              <div className="card" style={{ padding: 14 }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>Attending Mission</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#0b5ed7' }}>{stats.attending}</div>
              </div>
              <div className="card" style={{ padding: 14 }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>First-Time Missionaries</div>
                <div style={{ fontSize: 24, fontWeight: 700 }}>{stats.firstTimers}</div>
              </div>
              <div className="card" style={{ padding: 14 }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>Total Pledged</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: '#0b5ed7' }}>
                  KES {stats.totalPledged.toLocaleString()}
                </div>
              </div>
              <div className="card" style={{ padding: 14 }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>M-Pesa Paid</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#16a34a' }}>{stats.paid}</div>
              </div>
            </div>

            {/* Organized Filters */}
            <div className="card" style={{ padding: 14, marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <input
                type="text"
                className="form-control"
                placeholder="Search name, phone, course, travel from..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ flex: '1 1 220px' }}
              />
              <select
                className="form-control"
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value)}
                style={{ width: 140 }}
              >
                <option value="all">All Genders</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
              <select
                className="form-control"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                style={{ width: 150 }}
              >
                <option value="all">All Years</option>
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="4th Year">4th Year</option>
                <option value="5th Year">5th Year</option>
                <option value="6th Year">6th Year</option>
                <option value="Graduate">Graduate</option>
                <option value="Alumni">Alumni</option>
              </select>
              <select
                className="form-control"
                value={attendanceFilter}
                onChange={(e) => setAttendanceFilter(e.target.value)}
                style={{ width: 185 }}
              >
                <option value="all">All Attendance</option>
                <option value="Yes, Full Mission">Yes, Full Mission</option>
                <option value="Yes, Part of it">Yes, Part of it</option>
                <option value="No">No</option>
              </select>
              <select
                className="form-control"
                value={pledgeFilter}
                onChange={(e) => setPledgeFilter(e.target.value)}
                style={{ width: 165 }}
              >
                <option value="all">All Pledges</option>
                <option value="has_pledge">With Pledge</option>
                <option value="no_pledge">No Pledge</option>
                <option value="mpesa_paid">M-Pesa Paid</option>
              </select>
            </div>

            {/* Organized Registrations Table */}
            <div className="card" style={{ overflowX: 'auto' }}>
              {loading ? (
                <p style={{ padding: 20 }}>Loading registrations...</p>
              ) : filteredRegistrations.length === 0 ? (
                <p style={{ padding: 20, color: '#64748b' }}>No mission registrations found.</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Personal Details</th>
                      <th>Academic &amp; Mission</th>
                      <th>Logistics</th>
                      <th>Pledge / M-Pesa</th>
                      <th>Submitted</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRegistrations.map((r) => {
                      const resp = r.responses || {};
                      return (
                        <tr key={r.id}>
                          <td>{r.id}</td>
                          <td>
                            <strong>{r.fullName}</strong>
                            <div style={{ fontSize: 12, color: '#475569' }}>{r.phone}</div>
                            {r.email && <div style={{ fontSize: 11, color: '#64748b' }}>{r.email}</div>}
                          </td>
                          <td>
                            <div style={{ fontSize: 13 }}>
                              {r.gender || '—'} &bull; {r.yearOfStudy || '—'}
                            </div>
                            {Boolean(resp.course) && (
                              <div style={{ fontSize: 12, color: '#64748b' }}>{String(resp.course)}</div>
                            )}
                            {Boolean(resp.is_first_mission) && (
                              <div style={{ fontSize: 11, color: '#0b5ed7', marginTop: 2 }}>
                                First mission: {String(resp.is_first_mission)} &bull; {String(resp.gospel_sharing_comfort || '')}
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ fontSize: 12 }}>
                              <strong>Dec 20:</strong> {String(resp.attend_mission_dec20 || '—')}
                            </div>
                            <div style={{ fontSize: 12, color: '#475569' }}>
                              <strong>Fundraiser:</strong> {String(resp.attend_mega_fundraiser || '—')}
                              {r.tshirtSize ? ` • Shirt: ${r.tshirtSize}` : ''}
                            </div>
                            {resp.has_medical_condition === 'Yes' && (
                              <div style={{ fontSize: 11, color: '#dc2626', fontWeight: 600 }}>
                                Medical note attached
                              </div>
                            )}
                          </td>
                          <td>
                            {r.pledgeAmount ? `Pledge: KES ${r.pledgeAmount}` : '—'}
                            {r.paymentStatus !== 'none' && (
                              <div style={{ fontSize: 12, color: r.paymentStatus === 'completed' ? '#16a34a' : '#d97706' }}>
                                STK: {r.paymentStatus} {r.paymentAmount ? `(KES ${r.paymentAmount})` : ''}
                              </div>
                            )}
                          </td>
                          <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                            {new Date(r.createdAt).toLocaleDateString()}
                            {r.missionTitle && (
                              <div style={{ fontSize: 11, color: '#64748b' }}>{r.missionTitle}</div>
                            )}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => setSelectedReg(r)}
                                title="View full organized details"
                              >
                                <Eye size={15} />
                              </button>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleDeleteRegistration(r.id)}
                                title="Delete"
                                style={{ color: '#dc2626' }}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}

        {tab === 'groups' && <DoorToDoorGroupsTab />}

        {tab === 'builder' && (
          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h3 style={{ margin: 0 }}>Dynamic Form Fields</h3>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
                  Add, edit, hide, or remove any field. Changes sync immediately to /mission-register.
                </p>
              </div>
              <button className="btn btn-primary btn-sm" onClick={openAddField} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Plus size={16} />
                Add New Field
              </button>
            </div>

            {fieldsBySection.map(([sectionName, sectionFields]) => (
              <div key={sectionName} style={{ marginBottom: 22 }}>
                <h4 style={{ margin: '0 0 8px', paddingBottom: 6, borderBottom: '2px solid #e2e8f0', color: '#0b5ed7' }}>
                  {sectionName}
                </h4>
                <div style={{ overflowX: 'auto' }}>
                  <table className="table">
                    <thead>
                      <tr>
                        <th style={{ width: 60 }}>Order</th>
                        <th>Label &amp; Options</th>
                        <th style={{ width: 90 }}>Type</th>
                        <th style={{ width: 90 }}>Required</th>
                        <th style={{ width: 90 }}>Status</th>
                        <th style={{ width: 110 }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sectionFields.map((f) => (
                        <tr key={f.id} style={{ opacity: f.enabled === 1 ? 1 : 0.55 }}>
                          <td>{f.sortOrder}</td>
                          <td>
                            <strong>{f.label}</strong>
                            {f.options && f.options.length > 0 && (
                              <div style={{ fontSize: 12, color: '#64748b' }}>{f.options.join(' / ')}</div>
                            )}
                          </td>
                          <td><code>{f.fieldType}</code></td>
                          <td>{f.required === 1 ? 'Required' : 'Optional'}</td>
                          <td>
                            <button
                              className={`btn btn-sm ${f.enabled === 1 ? 'btn-primary' : 'btn-ghost'}`}
                              onClick={() => handleToggleEnabled(f)}
                            >
                              {f.enabled === 1 ? 'Active' : 'Hidden'}
                            </button>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button className="btn btn-ghost btn-sm" onClick={() => openEditField(f)} title="Edit field">
                                <Edit3 size={15} />
                              </button>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleDeleteField(f.id)}
                                title="Delete field"
                                style={{ color: '#dc2626' }}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Organized Registration Detail Modal */}
        {selectedReg && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.55)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: 16,
            }}
            onClick={() => setSelectedReg(null)}
          >
            <div
              className="card"
              style={{ maxWidth: 680, width: '100%', maxHeight: '88vh', overflowY: 'auto', padding: 22 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, paddingBottom: 10, borderBottom: '1px solid #e2e8f0' }}>
                <div>
                  <h3 style={{ margin: 0 }}>#{selectedReg.id} — {selectedReg.fullName}</h3>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                    Submitted {new Date(selectedReg.createdAt).toLocaleString()}
                    {selectedReg.missionTitle ? ` • ${selectedReg.missionTitle}` : ''}
                  </div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setSelectedReg(null)}>
                  <X size={18} />
                </button>
              </div>

              {fieldsBySection.map(([sectionName, sectionFields]) => (
                <div key={sectionName} style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#0b5ed7', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                    {sectionName}
                  </div>
                  <table className="table" style={{ marginBottom: 0 }}>
                    <tbody>
                      {sectionFields.map((f) => {
                        const val = selectedReg.responses?.[f.fieldKey];
                        const display = Array.isArray(val) ? val.join(', ') : String(val ?? '').trim();
                        return (
                          <tr key={f.fieldKey}>
                            <td style={{ fontWeight: 600, width: '46%', fontSize: 13 }}>{f.label}</td>
                            <td style={{ fontSize: 13 }}>{display || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}

              <div style={{ marginTop: 12, padding: 12, background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }}>
                <strong>M-Pesa Payment Status:</strong> {selectedReg.paymentStatus}
                {selectedReg.paymentAmount ? ` • KES ${selectedReg.paymentAmount}` : ''}
                {selectedReg.mpesaReceiptNumber ? ` • Receipt: ${selectedReg.mpesaReceiptNumber}` : ''}
              </div>
            </div>
          </div>
        )}

        {/* Centered Modal for Adding / Editing Any Form Field */}
        {showFieldModal && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.55)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: 16,
            }}
            onClick={() => setShowFieldModal(false)}
          >
            <div
              className="card"
              style={{ maxWidth: 620, width: '100%', maxHeight: '88vh', overflowY: 'auto', padding: 22 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0 }}>
                  {editingField ? `Edit Field: ${editingField.label}` : 'Add New Form Field'}
                </h3>
                <button className="btn btn-ghost btn-sm" onClick={() => setShowFieldModal(false)}>
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveField} style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
                  <div>
                    <label className="form-label">Section</label>
                    <input
                      list="mr-sections-list"
                      className="form-control"
                      required
                      value={fbSection}
                      onChange={(e) => setFbSection(e.target.value)}
                    />
                    <datalist id="mr-sections-list">
                      {DEFAULT_SECTIONS.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="form-label">Field Label</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      value={fbLabel}
                      onChange={(e) => setFbLabel(e.target.value)}
                      placeholder="e.g. Home Congregation"
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
                  <div>
                    <label className="form-label">Input Type</label>
                    <select
                      className="form-control"
                      value={fbType}
                      onChange={(e) => setFbType(e.target.value as MissionFieldType)}
                    >
                      <option value="text">Short Text</option>
                      <option value="tel">Phone Number</option>
                      <option value="email">Email</option>
                      <option value="number">Number</option>
                      <option value="textarea">Long Text (Textarea)</option>
                      <option value="radio">Radio Buttons (Single Choice)</option>
                      <option value="select">Dropdown (Select)</option>
                      <option value="checkbox">Checkboxes (Multiple Choice)</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Sort Order</label>
                    <input
                      type="number"
                      className="form-control"
                      value={fbSortOrder}
                      onChange={(e) => setFbSortOrder(Number(e.target.value))}
                    />
                  </div>
                </div>

                {['select', 'radio', 'checkbox'].includes(fbType) && (
                  <div>
                    <label className="form-label">Options (comma-separated)</label>
                    <input
                      type="text"
                      className="form-control"
                      required
                      placeholder="e.g. Option 1, Option 2, Option 3"
                      value={fbOptions}
                      onChange={(e) => setFbOptions(e.target.value)}
                    />
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
                  <div>
                    <label className="form-label">Placeholder (optional)</label>
                    <input
                      type="text"
                      className="form-control"
                      value={fbPlaceholder}
                      onChange={(e) => setFbPlaceholder(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label">Helper Text (optional)</label>
                    <input
                      type="text"
                      className="form-control"
                      value={fbHelper}
                      onChange={(e) => setFbHelper(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={fbRequired}
                      onChange={(e) => setFbRequired(e.target.checked)}
                    />
                    Required field
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={fbEnabled}
                      onChange={(e) => setFbEnabled(e.target.checked)}
                    />
                    Visible on form (Active)
                  </label>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setShowFieldModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingField}>
                    {savingField ? 'Saving...' : editingField ? 'Save Changes' : 'Create Field'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Mission Countdown Dates Modal */}
        {showCountdownModal && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.55)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: 16,
            }}
            onClick={() => setShowCountdownModal(false)}
          >
            <div
              className="card"
              style={{ maxWidth: 480, width: '100%', padding: 22 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0 }}>Mission Countdown &amp; Dates</h3>
                <button className="btn btn-ghost btn-sm" onClick={() => setShowCountdownModal(false)}>
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveCountdown} style={{ display: 'grid', gap: 12 }}>
                <div>
                  <label className="form-label">Mission Title</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={missionTitle}
                    onChange={(e) => setMissionTitle(e.target.value)}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="form-label">Start Date</label>
                    <input
                      type="date"
                      className="form-control"
                      required
                      value={missionStart}
                      onChange={(e) => setMissionStart(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label">End Date</label>
                    <input
                      type="date"
                      className="form-control"
                      required
                      value={missionEnd}
                      onChange={(e) => setMissionEnd(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <label className="form-label">WhatsApp Group Invite Link</label>
                  <input
                    type="url"
                    className="form-control"
                    placeholder="https://chat.whatsapp.com/..."
                    value={missionWhatsapp}
                    onChange={(e) => setMissionWhatsapp(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setShowCountdownModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingCountdown}>
                    {savingCountdown ? 'Saving...' : 'Save Dates'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Layout>
    </ProtectedRoute>
  );
}
