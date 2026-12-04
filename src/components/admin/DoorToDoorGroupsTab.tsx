'use client';

import { useState, useEffect, useMemo, FormEvent } from 'react';
import {
  Users,
  Sparkles,
  Lock,
  Unlock,
  UserPlus,
  Trash2,
  Download,
  Copy,
  Check,
  Crown,
  RefreshCw,
  X,
  RotateCcw,
} from 'lucide-react';

interface GroupMember {
  id: number;
  groupId: number;
  registrationId: number | null;
  memberName: string;
  memberPhone: string;
  gender: string | null;
  yearOfStudy: string | null;
  comfortLevel: string | null;
  experienceScore: number;
  experienceTier: 'leader' | 'intermediate' | 'new';
  roleInGroup: 'leader' | 'member';
  isManual: number;
}

interface MissionGroup {
  id: number;
  groupNumber: number;
  name: string;
  isLocked: number;
  members: GroupMember[];
}

interface SimpleReg {
  id: number;
  fullName: string;
  phone: string;
  gender: string | null;
  yearOfStudy: string | null;
}

export default function DoorToDoorGroupsTab() {
  const [groups, setGroups] = useState<MissionGroup[]>([]);
  const [unassigned, setUnassigned] = useState<SimpleReg[]>([]);
  const [excluded, setExcluded] = useState<SimpleReg[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copiedWa, setCopiedWa] = useState(false);

  // Manual Add Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [mName, setMName] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mGender, setMGender] = useState('Male');
  const [mYear, setMYear] = useState('1st Year');
  const [mTier, setMTier] = useState<'leader' | 'intermediate' | 'new'>('new');
  const [mGroupId, setMGroupId] = useState('auto');

  const loadGroups = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/mission-groups', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load groups');
      setGroups(data.groups || []);
      setUnassigned(data.unassigned || []);
      setExcluded(data.excluded || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load door-to-door groups.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGroups();
  }, []);

  const runAction = async (
    action: 'assign_unassigned' | 'rebalance_small' | 'regenerate_all',
    confirmMsg?: string
  ) => {
    if (confirmMsg && !confirm(confirmMsg)) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/mission-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');
      setSuccess(data.message || 'Done.');
      await loadGroups();
    } catch (err: any) {
      setError(err.message || 'Failed to run grouping action.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleLock = async (g: MissionGroup) => {
    setError('');
    try {
      const res = await fetch('/api/mission-groups', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupId: g.id, isLocked: g.isLocked === 1 ? 0 : 1 }),
      });
      if (!res.ok) throw new Error('Failed to toggle lock');
      await loadGroups();
    } catch (err: any) {
      setError(err.message || 'Lock toggle failed.');
    }
  };

  const handleMoveMember = async (memberId: number, targetGroupId: string) => {
    if (!targetGroupId) return;
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/mission-groups', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId, targetGroupId: Number(targetGroupId) }),
      });
      if (!res.ok) throw new Error('Failed to move member');
      setSuccess('Member moved without disturbing other groups.');
      await loadGroups();
    } catch (err: any) {
      setError(err.message || 'Move failed.');
    }
  };

  const handleSetLeader = async (m: GroupMember) => {
    setError('');
    try {
      const nextRole = m.roleInGroup === 'leader' ? 'member' : 'leader';
      const res = await fetch('/api/mission-groups', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: m.id, roleInGroup: nextRole }),
      });
      if (!res.ok) throw new Error('Failed to update role');
      await loadGroups();
    } catch (err: any) {
      setError(err.message || 'Role update failed.');
    }
  };

  const handleRemoveMember = async (m: GroupMember) => {
    if (!confirm(`Remove ${m.memberName} from ${groups.find((g) => g.id === m.groupId)?.name || 'group'}?`)) {
      return;
    }
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`/api/mission-groups?memberId=${m.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to remove member');
      setSuccess(
        `${data.message} Other groups were left untouched. Click "Rebalance Small Groups" if a 1-person group remains.`
      );
      await loadGroups();
    } catch (err: any) {
      setError(err.message || 'Remove failed.');
    }
  };

  const handleReInclude = async (regId: number) => {
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/mission-groups', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registrationId: regId, groupingExcluded: 0 }),
      });
      if (!res.ok) throw new Error('Failed to re-include');
      setSuccess('Member re-included. Click "Assign Unassigned" to place them in a group.');
      await loadGroups();
    } catch (err: any) {
      setError(err.message || 'Re-include failed.');
    }
  };

  const handleAddManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/mission-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_manual_member',
          memberName: mName,
          memberPhone: mPhone,
          gender: mGender,
          yearOfStudy: mYear,
          experienceTier: mTier,
          groupId: mGroupId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add member');
      setShowAddModal(false);
      setMName('');
      setMPhone('');
      setSuccess(data.message || 'Member added.');
      await loadGroups();
    } catch (err: any) {
      setError(err.message || 'Failed to add member.');
    } finally {
      setBusy(false);
    }
  };

  const copyWhatsAppList = () => {
    const lines: string[] = ['*TUMSDA MISSION — DOOR-TO-DOOR GROUPS*', ''];
    for (const g of groups) {
      if (g.members.length === 0) continue;
      lines.push(`*${g.name}*`);
      g.members.forEach((m, idx) => {
        const roleTag = m.roleInGroup === 'leader' ? ' (Leader)' : '';
        lines.push(`${idx + 1}. ${m.memberName} — ${m.memberPhone}${roleTag}`);
      });
      lines.push('');
    }
    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedWa(true);
    setTimeout(() => setCopiedWa(false), 2500);
  };

  const totalAssigned = useMemo(
    () => groups.reduce((sum, g) => sum + g.members.length, 0),
    [groups]
  );

  const tierBadgeColor = (tier: string) => {
    if (tier === 'leader') return { bg: '#dbeafe', fg: '#1d4ed8', label: 'Leader Tier' };
    if (tier === 'intermediate') return { bg: '#fef3c7', fg: '#92400e', label: 'Intermediate' };
    return { bg: '#f1f5f9', fg: '#475569', label: 'New / Mentee' };
  };

  return (
    <div>
      {/* Action Toolbar */}
      <div className="card" style={{ padding: 14, marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={() => runAction('assign_unassigned')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Sparkles size={15} />
            Assign Unassigned ({unassigned.length})
          </button>
          <button
            className="btn btn-ghost btn-sm"
            disabled={busy}
            onClick={() => runAction('rebalance_small')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            title="Moves lone 1-person group members into open < 3 slots without disturbing intact groups"
          >
            <RefreshCw size={15} />
            Rebalance Small Groups
          </button>
          <button
            className="btn btn-ghost btn-sm"
            disabled={busy}
            onClick={() =>
              runAction(
                'regenerate_all',
                'Regenerate all UNLOCKED groups from scratch? Locked groups will stay untouched.'
              )
            }
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Users size={15} />
            Regenerate Unlocked
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setShowAddModal(true)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <UserPlus size={15} />
            Add Member Manually
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            className="btn btn-ghost btn-sm"
            onClick={copyWhatsAppList}
            disabled={groups.length === 0}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            {copiedWa ? <Check size={15} /> : <Copy size={15} />}
            {copiedWa ? 'Copied for WhatsApp!' : 'Copy WhatsApp List'}
          </button>
          <a
            href="/api/mission-groups/export"
            className="btn btn-primary btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}
          >
            <Download size={15} />
            Export Groups CSV
          </a>
        </div>
      </div>

      {error && <div className="alert alert-danger" style={{ marginBottom: 14 }}>{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: 14 }}>{success}</div>}

      {/* Summary Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 18 }}>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: '#64748b' }}>Total Groups</div>
          <div style={{ fontSize: 24, fontWeight: 700 }}>{groups.length}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: '#64748b' }}>Assigned Members</div>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#0b5ed7' }}>{totalAssigned}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: '#64748b' }}>Unassigned Eligible</div>
          <div style={{ fontSize: 24, fontWeight: 700, color: unassigned.length > 0 ? '#d97706' : '#16a34a' }}>
            {unassigned.length}
          </div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 12, color: '#64748b' }}>Removed / Excluded</div>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#64748b' }}>{excluded.length}</div>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ padding: 20 }}>Loading door-to-door groups...</div>
      ) : groups.length === 0 ? (
        <div className="card" style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>
          No door-to-door groups yet. Click <strong>Assign Unassigned</strong> to create balanced groups of 3.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: 14 }}>
          {groups.map((g) => {
            const males = g.members.filter((m) => (m.gender || '').toLowerCase() === 'male').length;
            const females = g.members.filter((m) => (m.gender || '').toLowerCase() === 'female').length;

            return (
              <div
                key={g.id}
                className="card"
                style={{
                  padding: 16,
                  border: g.isLocked === 1 ? '1.5px solid #0b5ed7' : '1px solid #e2e8f0',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #e2e8f0' }}>
                  <div>
                    <strong style={{ fontSize: 16, color: '#0b5ed7' }}>{g.name}</strong>
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      {g.members.length}/3 members &bull; {males}M / {females}F
                    </div>
                  </div>
                  <button
                    className={`btn btn-sm ${g.isLocked === 1 ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => handleToggleLock(g)}
                    title={g.isLocked === 1 ? 'Group is locked' : 'Lock group to protect from auto-changes'}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    {g.isLocked === 1 ? <Lock size={14} /> : <Unlock size={14} />}
                    {g.isLocked === 1 ? 'Locked' : 'Lock'}
                  </button>
                </div>

                {g.members.length === 0 ? (
                  <p style={{ fontSize: 13, color: '#64748b', margin: 0 }}>Empty group</p>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {g.members.map((m) => {
                      const badge = tierBadgeColor(m.experienceTier);
                      return (
                        <div
                          key={m.id}
                          style={{
                            padding: 10,
                            borderRadius: 8,
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                {m.memberName}
                                {m.roleInGroup === 'leader' && (
                                  <span style={{ fontSize: 11, background: '#0b5ed7', color: '#fff', padding: '1px 7px', borderRadius: 999 }}>
                                    Leader
                                  </span>
                                )}
                                {m.isManual === 1 && (
                                  <span style={{ fontSize: 11, background: '#e2e8f0', color: '#334155', padding: '1px 6px', borderRadius: 999 }}>
                                    Manual
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                                {m.memberPhone} &bull; {m.gender || '—'} &bull; {m.yearOfStudy || '—'}
                              </div>
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 5 }}>
                                <span style={{ fontSize: 11, background: badge.bg, color: badge.fg, padding: '2px 7px', borderRadius: 6, fontWeight: 600 }}>
                                  {badge.label}
                                </span>
                                {m.comfortLevel && (
                                  <span style={{ fontSize: 11, color: '#64748b' }}>
                                    {m.comfortLevel}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div style={{ display: 'flex', gap: 4 }}>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleSetLeader(m)}
                                title={m.roleInGroup === 'leader' ? 'Unset Leader' : 'Set as Group Leader'}
                                style={{ color: m.roleInGroup === 'leader' ? '#0b5ed7' : '#64748b' }}
                              >
                                <Crown size={14} />
                              </button>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleRemoveMember(m)}
                                title="Remove from grouping"
                                style={{ color: '#dc2626' }}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>

                          <div style={{ marginTop: 8 }}>
                            <select
                              className="form-control"
                              style={{ fontSize: 12, padding: '4px 8px', height: 'auto' }}
                              value=""
                              onChange={(e) => handleMoveMember(m.id, e.target.value)}
                            >
                              <option value="">Move to another group...</option>
                              {groups
                                .filter((other) => other.id !== g.id)
                                .map((other) => (
                                  <option key={other.id} value={other.id}>
                                    {other.name} ({other.members.length}/3)
                                  </option>
                                ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Excluded / Removed Registrations */}
      {excluded.length > 0 && (
        <div className="card" style={{ padding: 16, marginTop: 18 }}>
          <h4 style={{ margin: '0 0 10px', fontSize: 14, color: '#475569' }}>
            Removed / Excluded from Door-to-Door Grouping ({excluded.length})
          </h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {excluded.map((r) => (
              <div
                key={r.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 10px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 8,
                  fontSize: 13,
                }}
              >
                <span>
                  {r.fullName} ({r.phone})
                </span>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleReInclude(r.id)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 6px', fontSize: 12 }}
                >
                  <RotateCcw size={12} />
                  Re-include
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Manual Add Member Modal */}
      {showAddModal && (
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
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="card"
            style={{ maxWidth: 480, width: '100%', padding: 22 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Add Member Manually</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowAddModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddManualSubmit} style={{ display: 'grid', gap: 12 }}>
              <div>
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label">Phone / WhatsApp</label>
                <input
                  type="tel"
                  className="form-control"
                  required
                  value={mPhone}
                  onChange={(e) => setMPhone(e.target.value)}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="form-label">Gender</label>
                  <select className="form-control" value={mGender} onChange={(e) => setMGender(e.target.value)}>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Year of Study</label>
                  <select className="form-control" value={mYear} onChange={(e) => setMYear(e.target.value)}>
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                    <option value="5th Year">5th Year</option>
                    <option value="6th Year">6th Year</option>
                    <option value="Graduate">Graduate</option>
                    <option value="Alumni">Alumni</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="form-label">Experience Tier</label>
                  <select
                    className="form-control"
                    value={mTier}
                    onChange={(e) => setMTier(e.target.value as any)}
                  >
                    <option value="leader">Leader Tier (Experienced)</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="new">New / Needs Mentorship</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Assign to Group</label>
                  <select
                    className="form-control"
                    value={mGroupId}
                    onChange={(e) => setMGroupId(e.target.value)}
                  >
                    <option value="auto">Auto (Open slot / New group)</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.members.length}/3)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Adding...' : 'Add to Group'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
