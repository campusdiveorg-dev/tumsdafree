import { db } from '@/lib/db';
import {
  missionRegistrations,
  missionGroups,
  missionGroupMembers,
} from '@/lib/schema';
import { ensureMissionTables, getCurrentMission } from '@/lib/missionForm';
import { asc, eq, inArray } from 'drizzle-orm';

export type ExperienceTier = 'leader' | 'intermediate' | 'new';

export interface CandidateMember {
  registrationId: number | null;
  memberName: string;
  memberPhone: string;
  gender: string | null;
  yearOfStudy: string | null;
  comfortLevel: string | null;
  experienceScore: number;
  experienceTier: ExperienceTier;
  isManual: number;
}

export function scoreRegistration(reg: {
  yearOfStudy?: string | null;
  responses?: Record<string, unknown> | null;
}): { score: number; tier: ExperienceTier; comfortLevel: string | null } {
  const resp = (reg.responses || {}) as Record<string, unknown>;
  let score = 0;

  const missionsCount = String(resp.missions_attended_count || '');
  if (missionsCount === 'More than 5') score += 5;
  else if (missionsCount === '3-5') score += 4;
  else if (missionsCount === '1-2') score += 2;

  if (String(resp.is_first_mission || '') === 'No') score += 1;
  if (String(resp.done_door_to_door || '') === 'Yes') score += 3;

  const comfort = String(resp.gospel_sharing_comfort || '').trim() || null;
  if (comfort === 'Very comfortable') score += 4;
  else if (comfort === 'A bit shy') score += 2;

  if (String(resp.led_someone_to_christ || '') === 'Yes') score += 2;

  const seniorYears = ['3rd Year', '4th Year', '5th Year', '6th Year', 'Graduate', 'Alumni'];
  if (seniorYears.includes(String(reg.yearOfStudy || ''))) score += 1;

  const tier: ExperienceTier =
    score >= 8 ? 'leader' : score >= 4 ? 'intermediate' : 'new';

  return { score, tier, comfortLevel: comfort };
}

function isAttending(responses: Record<string, unknown> | null | undefined): boolean {
  const att = String(responses?.attend_mission_dec20 || '').trim();
  // Include Yes, Full Mission, Yes, Part of it, or blank (if field was hidden/optional); exclude explicit 'No'
  return att !== 'No';
}

function interleaveByGender<T extends { gender: string | null; experienceScore: number }>(
  items: T[]
): T[] {
  const males = items
    .filter((i) => (i.gender || '').toLowerCase() === 'male')
    .sort((a, b) => b.experienceScore - a.experienceScore);
  const females = items
    .filter((i) => (i.gender || '').toLowerCase() === 'female')
    .sort((a, b) => b.experienceScore - a.experienceScore);
  const others = items
    .filter((i) => {
      const g = (i.gender || '').toLowerCase();
      return g !== 'male' && g !== 'female';
    })
    .sort((a, b) => b.experienceScore - a.experienceScore);

  const result: T[] = [];
  let mi = 0;
  let fi = 0;
  let turnMale = males.length >= females.length;

  while (mi < males.length || fi < females.length) {
    if (turnMale && mi < males.length) {
      result.push(males[mi++]);
    } else if (!turnMale && fi < females.length) {
      result.push(females[fi++]);
    } else if (mi < males.length) {
      result.push(males[mi++]);
    } else if (fi < females.length) {
      result.push(females[fi++]);
    }
    turnMale = !turnMale;
  }
  result.push(...others);
  return result;
}

function scoreGroupFit(
  members: Array<{ gender: string | null; experienceTier: string }>,
  candidate: CandidateMember
): number {
  let fit = 0;
  // Prefer filling smaller groups first (e.g. 1 before 2)
  fit += (3 - members.length) * 20;

  const candGender = (candidate.gender || '').toLowerCase();
  const maleCount = members.filter((m) => (m.gender || '').toLowerCase() === 'male').length;
  const femaleCount = members.filter((m) => (m.gender || '').toLowerCase() === 'female').length;

  if (candGender === 'male') {
    if (maleCount === 0) fit += 25; // brings gender balance
    else if (maleCount === 1 && femaleCount === 0) fit -= 10;
    else if (maleCount >= 2) fit -= 35; // avoid 3 males if possible
  } else if (candGender === 'female') {
    if (femaleCount === 0) fit += 25;
    else if (femaleCount === 1 && maleCount === 0) fit -= 10;
    else if (femaleCount >= 2) fit -= 35;
  }

  const hasLeader = members.some((m) => m.experienceTier === 'leader');
  if (candidate.experienceTier === 'leader') {
    fit += hasLeader ? -15 : 30;
  } else if (candidate.experienceTier === 'new') {
    fit += hasLeader ? 20 : 0;
  } else {
    fit += 10;
  }

  return fit;
}

async function refreshGroupLeaders(groupIds: number[]) {
  if (groupIds.length === 0) return;
  const rows = await db
    .select()
    .from(missionGroupMembers)
    .where(inArray(missionGroupMembers.groupId, groupIds));

  const byGroup = new Map<number, typeof rows>();
  for (const r of rows) {
    if (!byGroup.has(r.groupId)) byGroup.set(r.groupId, []);
    byGroup.get(r.groupId)!.push(r);
  }

  for (const [, members] of Array.from(byGroup.entries())) {
    if (members.length === 0) continue;
    // Keep existing manual leader if any; otherwise pick highest experienceScore
    const sorted = [...members].sort((a, b) => b.experienceScore - a.experienceScore);
    const bestId = sorted[0].id;
    for (const m of members) {
      const targetRole = m.id === bestId ? 'leader' : 'member';
      if (m.roleInGroup !== targetRole) {
        await db
          .update(missionGroupMembers)
          .set({ roleInGroup: targetRole })
          .where(eq(missionGroupMembers.id, m.id));
      }
    }
  }
}

/**
 * Incrementally assigns any unassigned eligible registrants into unlocked groups (< 3 members)
 * or creates new groups of 3, WITHOUT disturbing existing group members.
 */
export async function autoAssignUnassignedGroups(): Promise<{ assignedCount: number }> {
  await ensureMissionTables();
  const currentMission = await getCurrentMission();

  const [allRegs, allGroups, allMembers] = await Promise.all([
    db.select().from(missionRegistrations).orderBy(asc(missionRegistrations.id)),
    db.select().from(missionGroups).orderBy(asc(missionGroups.groupNumber), asc(missionGroups.id)),
    db.select().from(missionGroupMembers),
  ]);

  const assignedRegIds = new Set(
    allMembers.map((m) => m.registrationId).filter((id): id is number => id !== null)
  );

  const unassignedCandidates: CandidateMember[] = allRegs
    .filter(
      (r) =>
        r.groupingExcluded === 0 &&
        !assignedRegIds.has(r.id) &&
        isAttending(r.responses)
    )
    .map((r) => {
      const { score, tier, comfortLevel } = scoreRegistration(r);
      return {
        registrationId: r.id,
        memberName: r.fullName,
        memberPhone: r.phone,
        gender: r.gender,
        yearOfStudy: r.yearOfStudy,
        comfortLevel,
        experienceScore: score,
        experienceTier: tier,
        isManual: 0,
      };
    });

  if (unassignedCandidates.length === 0) {
    return { assignedCount: 0 };
  }

  // Order candidates: leaders first, then intermediate, then new, interleaved by gender
  const ordered = [
    ...interleaveByGender(unassignedCandidates.filter((c) => c.experienceTier === 'leader')),
    ...interleaveByGender(unassignedCandidates.filter((c) => c.experienceTier === 'intermediate')),
    ...interleaveByGender(unassignedCandidates.filter((c) => c.experienceTier === 'new')),
  ];

  // Track unlocked groups & their current member lists
  const groupState = allGroups.map((g) => ({
    id: g.id,
    groupNumber: g.groupNumber,
    isLocked: g.isLocked === 1,
    members: allMembers
      .filter((m) => m.groupId === g.id)
      .map((m) => ({
        gender: m.gender,
        experienceTier: m.experienceTier,
      })),
  }));

  let maxGroupNumber = groupState.reduce((max, g) => Math.max(max, g.groupNumber), 0);
  const touchedGroupIds = new Set<number>();

  for (const cand of ordered) {
    const openUnlocked = groupState.filter((g) => !g.isLocked && g.members.length < 3);

    let targetGroup = openUnlocked.sort(
      (a, b) => scoreGroupFit(b.members, cand) - scoreGroupFit(a.members, cand)
    )[0];

    if (!targetGroup) {
      maxGroupNumber += 1;
      const [insertedGroup] = await db.insert(missionGroups).values({
        missionId: currentMission?.id ?? null,
        groupNumber: maxGroupNumber,
        name: `Group ${maxGroupNumber}`,
        isLocked: 0,
      });
      targetGroup = {
        id: Number(insertedGroup.insertId),
        groupNumber: maxGroupNumber,
        isLocked: false,
        members: [],
      };
      groupState.push(targetGroup);
    }

    await db.insert(missionGroupMembers).values({
      groupId: targetGroup.id,
      registrationId: cand.registrationId,
      memberName: cand.memberName,
      memberPhone: cand.memberPhone,
      gender: cand.gender,
      yearOfStudy: cand.yearOfStudy,
      comfortLevel: cand.comfortLevel,
      experienceScore: cand.experienceScore,
      experienceTier: cand.experienceTier,
      roleInGroup: 'member',
      isManual: cand.isManual,
    });

    targetGroup.members.push({
      gender: cand.gender,
      experienceTier: cand.experienceTier,
    });
    touchedGroupIds.add(targetGroup.id);
  }

  await refreshGroupLeaders(Array.from(touchedGroupIds));
  return { assignedCount: ordered.length };
}

/**
 * Rebalances ONLY unlocked groups that have < 2 members (e.g. after someone was removed)
 * without touching intact groups of 2-3 or locked groups.
 */
export async function rebalanceSmallGroups(): Promise<{ movedCount: number }> {
  await ensureMissionTables();
  const [allGroups, allMembers] = await Promise.all([
    db.select().from(missionGroups).orderBy(asc(missionGroups.groupNumber)),
    db.select().from(missionGroupMembers),
  ]);

  const membersByGroup = new Map<number, typeof allMembers>();
  for (const g of allGroups) membersByGroup.set(g.id, []);
  for (const m of allMembers) {
    if (!membersByGroup.has(m.groupId)) membersByGroup.set(m.groupId, []);
    membersByGroup.get(m.groupId)!.push(m);
  }

  // Delete empty unlocked groups first
  for (const g of allGroups) {
    if (g.isLocked === 0 && (membersByGroup.get(g.id)?.length || 0) === 0) {
      await db.delete(missionGroups).where(eq(missionGroups.id, g.id));
    }
  }

  // Find unlocked 1-person groups
  const loneGroups = allGroups.filter(
    (g) => g.isLocked === 0 && (membersByGroup.get(g.id)?.length || 0) === 1
  );
  if (loneGroups.length === 0) return { movedCount: 0 };

  let movedCount = 0;
  const touched = new Set<number>();

  for (const lg of loneGroups) {
    const loneMembers = membersByGroup.get(lg.id) || [];
    if (loneMembers.length !== 1) continue;
    const member = loneMembers[0];

    // Look for an unlocked group with 1 or 2 members (other than this group)
    const candidates = allGroups.filter(
      (g) =>
        g.id !== lg.id &&
        g.isLocked === 0 &&
        (membersByGroup.get(g.id)?.length || 0) >= 1 &&
        (membersByGroup.get(g.id)?.length || 0) < 3
    );

    if (candidates.length === 0) continue;

    candidates.sort((a, b) => {
      const ma = membersByGroup.get(a.id) || [];
      const mb = membersByGroup.get(b.id) || [];
      return (
        scoreGroupFit(mb, {
          registrationId: member.registrationId,
          memberName: member.memberName,
          memberPhone: member.memberPhone,
          gender: member.gender,
          yearOfStudy: member.yearOfStudy,
          comfortLevel: member.comfortLevel,
          experienceScore: member.experienceScore,
          experienceTier: member.experienceTier as ExperienceTier,
          isManual: member.isManual,
        }) -
        scoreGroupFit(ma, {
          registrationId: member.registrationId,
          memberName: member.memberName,
          memberPhone: member.memberPhone,
          gender: member.gender,
          yearOfStudy: member.yearOfStudy,
          comfortLevel: member.comfortLevel,
          experienceScore: member.experienceScore,
          experienceTier: member.experienceTier as ExperienceTier,
          isManual: member.isManual,
        })
      );
    });

    const dest = candidates[0];
    await db
      .update(missionGroupMembers)
      .set({ groupId: dest.id })
      .where(eq(missionGroupMembers.id, member.id));

    membersByGroup.get(dest.id)!.push({ ...member, groupId: dest.id });
    membersByGroup.set(lg.id, []);
    await db.delete(missionGroups).where(eq(missionGroups.id, lg.id));
    touched.add(dest.id);
    movedCount++;
  }

  await refreshGroupLeaders(Array.from(touched));
  return { movedCount };
}

/**
 * Full balanced regeneration of all UNLOCKED groups (keeps locked groups intact).
 * Groups of 3, balanced by Experience Tier (Leader -> Intermediate -> New) & Gender.
 */
export async function regenerateUnlockedGroups(): Promise<{ groupCount: number; memberCount: number }> {
  await ensureMissionTables();
  const currentMission = await getCurrentMission();

  const [allRegs, allGroups, allMembers] = await Promise.all([
    db.select().from(missionRegistrations).orderBy(asc(missionRegistrations.id)),
    db.select().from(missionGroups).orderBy(asc(missionGroups.groupNumber)),
    db.select().from(missionGroupMembers),
  ]);

  const lockedGroupIds = new Set(allGroups.filter((g) => g.isLocked === 1).map((g) => g.id));
  const lockedRegIds = new Set(
    allMembers
      .filter((m) => lockedGroupIds.has(m.groupId) && m.registrationId !== null)
      .map((m) => m.registrationId as number)
  );

  // Preserve manual walk-in members (registrationId === null) from unlocked groups
  const manualWalkIns: CandidateMember[] = allMembers
    .filter((m) => !lockedGroupIds.has(m.groupId) && m.registrationId === null)
    .map((m) => ({
      registrationId: null,
      memberName: m.memberName,
      memberPhone: m.memberPhone,
      gender: m.gender,
      yearOfStudy: m.yearOfStudy,
      comfortLevel: m.comfortLevel,
      experienceScore: m.experienceScore,
      experienceTier: m.experienceTier as ExperienceTier,
      isManual: 1,
    }));

  // Delete all unlocked groups (cascade deletes their mission_group_members)
  const unlockedIds = allGroups.filter((g) => g.isLocked === 0).map((g) => g.id);
  if (unlockedIds.length > 0) {
    await db.delete(missionGroups).where(inArray(missionGroups.id, unlockedIds));
  }

  const eligibleFromRegs: CandidateMember[] = allRegs
    .filter(
      (r) =>
        r.groupingExcluded === 0 &&
        !lockedRegIds.has(r.id) &&
        isAttending(r.responses)
    )
    .map((r) => {
      const { score, tier, comfortLevel } = scoreRegistration(r);
      return {
        registrationId: r.id,
        memberName: r.fullName,
        memberPhone: r.phone,
        gender: r.gender,
        yearOfStudy: r.yearOfStudy,
        comfortLevel,
        experienceScore: score,
        experienceTier: tier,
        isManual: 0,
      };
    });

  const poolCandidates = [...eligibleFromRegs, ...manualWalkIns];
  if (poolCandidates.length === 0) {
    return { groupCount: 0, memberCount: 0 };
  }

  // Determine optimal number of groups of ~3 (avoid 1-person remainder)
  let numGroups = Math.ceil(poolCandidates.length / 3);
  if (poolCandidates.length % 3 === 1 && poolCandidates.length >= 4) {
    // e.g. 4 -> 2 groups of 2; 7 -> 2 groups of 3? Wait: 7 -> 3 groups (3,2,2) or 2 groups (4,3)
    // Keeping ceil(n/3) gives 3,2,2 which keeps max size <= 3!
    numGroups = Math.ceil(poolCandidates.length / 3);
  }

  const ordered = [
    ...interleaveByGender(poolCandidates.filter((c) => c.experienceTier === 'leader')),
    ...interleaveByGender(poolCandidates.filter((c) => c.experienceTier === 'intermediate')),
    ...interleaveByGender(poolCandidates.filter((c) => c.experienceTier === 'new')),
  ];

  // Create buckets and distribute via snake/fit so every group gets 1 leader + gender balance
  const buckets: CandidateMember[][] = Array.from({ length: numGroups }, () => []);
  const maxPerGroup = Math.ceil(ordered.length / numGroups);

  for (const cand of ordered) {
    // Find bucket with space (< maxPerGroup) and best gender+experience fit
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < numGroups; i++) {
      if (buckets[i].length >= maxPerGroup) continue;
      // Prefer filling smaller buckets first so sizes are 3,3,2 rather than 3,3,1
      const sizeBalance = (maxPerGroup - buckets[i].length) * 15;
      const fit = scoreGroupFit(buckets[i], cand) + sizeBalance;
      if (fit > bestScore) {
        bestScore = fit;
        bestIdx = i;
      }
    }
    buckets[bestIdx].push(cand);
  }

  const lockedMaxNum = allGroups
    .filter((g) => g.isLocked === 1)
    .reduce((max, g) => Math.max(max, g.groupNumber), 0);

  const createdGroupIds: number[] = [];
  for (let i = 0; i < buckets.length; i++) {
    if (buckets[i].length === 0) continue;
    const groupNumber = lockedMaxNum + i + 1;
    const [inserted] = await db.insert(missionGroups).values({
      missionId: currentMission?.id ?? null,
      groupNumber,
      name: `Group ${groupNumber}`,
      isLocked: 0,
    });
    const groupId = Number(inserted.insertId);
    createdGroupIds.push(groupId);

    for (const m of buckets[i]) {
      await db.insert(missionGroupMembers).values({
        groupId,
        registrationId: m.registrationId,
        memberName: m.memberName,
        memberPhone: m.memberPhone,
        gender: m.gender,
        yearOfStudy: m.yearOfStudy,
        comfortLevel: m.comfortLevel,
        experienceScore: m.experienceScore,
        experienceTier: m.experienceTier,
        roleInGroup: 'member',
        isManual: m.isManual,
      });
    }
  }

  await refreshGroupLeaders(createdGroupIds);
  return { groupCount: createdGroupIds.length, memberCount: ordered.length };
}
