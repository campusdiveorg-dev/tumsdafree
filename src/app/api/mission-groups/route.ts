import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import {
  missionGroups,
  missionGroupMembers,
  missionRegistrations,
} from '@/lib/schema';
import { jsonOk, jsonError } from '@/lib/response';
import { requireAdmin } from '@/lib/auth';
import { ensureMissionTables, getCurrentMission } from '@/lib/missionForm';
import {
  autoAssignUnassignedGroups,
  rebalanceSmallGroups,
  regenerateUnlockedGroups,
  scoreRegistration,
} from '@/lib/missionGrouping';
import { asc, eq } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    await ensureMissionTables();

    const [groups, members, registrations] = await Promise.all([
      db.select().from(missionGroups).orderBy(asc(missionGroups.groupNumber), asc(missionGroups.id)),
      db.select().from(missionGroupMembers).orderBy(asc(missionGroupMembers.id)),
      db.select().from(missionRegistrations).orderBy(asc(missionRegistrations.id)),
    ]);

    const assignedRegIds = new Set(
      members.map((m) => m.registrationId).filter((id): id is number => id !== null)
    );

    const groupsWithMembers = groups.map((g) => ({
      ...g,
      members: members
        .filter((m) => m.groupId === g.id)
        .sort((a, b) => {
          if (a.roleInGroup === 'leader' && b.roleInGroup !== 'leader') return -1;
          if (b.roleInGroup === 'leader' && a.roleInGroup !== 'leader') return 1;
          return b.experienceScore - a.experienceScore;
        }),
    }));

    const unassigned = registrations.filter((r) => {
      const att = String(r.responses?.attend_mission_dec20 || '').trim();
      return r.groupingExcluded === 0 && !assignedRegIds.has(r.id) && att !== 'No';
    });

    const excluded = registrations.filter((r) => r.groupingExcluded === 1);

    return jsonOk({
      groups: groupsWithMembers,
      unassigned,
      excluded,
    });
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-groups GET]', err);
    return jsonError('Failed to load door-to-door groups.', 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    await ensureMissionTables();
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '');

    if (action === 'assign_unassigned') {
      const result = await autoAssignUnassignedGroups();
      return jsonOk({
        message:
          result.assignedCount > 0
            ? `Assigned ${result.assignedCount} unassigned member(s) without disturbing existing groups.`
            : 'All eligible attendees are already assigned.',
        ...result,
      });
    }

    if (action === 'rebalance_small') {
      const result = await rebalanceSmallGroups();
      return jsonOk({
        message:
          result.movedCount > 0
            ? `Rebalanced ${result.movedCount} lone member(s) into open group slots.`
            : 'No under-sized (1-person) unlocked groups needed rebalancing.',
        ...result,
      });
    }

    if (action === 'regenerate_all') {
      const result = await regenerateUnlockedGroups();
      return jsonOk({
        message: `Generated ${result.groupCount} balanced group(s) across ${result.memberCount} attendee(s).`,
        ...result,
      });
    }

    if (action === 'add_manual_member') {
      const memberName = String(body.memberName || '').trim();
      const memberPhone = String(body.memberPhone || '').trim();
      const gender = body.gender ? String(body.gender).trim() : null;
      const yearOfStudy = body.yearOfStudy ? String(body.yearOfStudy).trim() : null;
      const experienceTier = ['leader', 'intermediate', 'new'].includes(body.experienceTier)
        ? body.experienceTier
        : 'new';
      const experienceScore =
        experienceTier === 'leader' ? 10 : experienceTier === 'intermediate' ? 5 : 1;
      const registrationId = body.registrationId ? Number(body.registrationId) : null;

      if (!memberName || !memberPhone) {
        return jsonError('Name and phone number are required.', 422);
      }

      if (registrationId) {
        await db
          .update(missionRegistrations)
          .set({ groupingExcluded: 0 })
          .where(eq(missionRegistrations.id, registrationId));
      }

      let targetGroupId = body.groupId && body.groupId !== 'auto' ? Number(body.groupId) : 0;

      if (!targetGroupId) {
        // Place in first unlocked group with < 3 members, or create a new group
        const groups = await db
          .select()
          .from(missionGroups)
          .orderBy(asc(missionGroups.groupNumber));
        const members = await db.select().from(missionGroupMembers);

        const openGroup = groups.find(
          (g) => g.isLocked === 0 && members.filter((m) => m.groupId === g.id).length < 3
        );

        if (openGroup) {
          targetGroupId = openGroup.id;
        } else {
          const currentMission = await getCurrentMission();
          const nextNum = groups.reduce((max, g) => Math.max(max, g.groupNumber), 0) + 1;
          const [ins] = await db.insert(missionGroups).values({
            missionId: currentMission?.id ?? null,
            groupNumber: nextNum,
            name: `Group ${nextNum}`,
            isLocked: 0,
          });
          targetGroupId = Number(ins.insertId);
        }
      }

      let resolvedScore = experienceScore;
      let resolvedTier = experienceTier;
      let comfortLevel: string | null = null;
      if (registrationId) {
        const [reg] = await db
          .select()
          .from(missionRegistrations)
          .where(eq(missionRegistrations.id, registrationId))
          .limit(1);
        if (reg) {
          const scored = scoreRegistration(reg);
          resolvedScore = scored.score;
          resolvedTier = scored.tier;
          comfortLevel = scored.comfortLevel;
        }
      }

      await db.insert(missionGroupMembers).values({
        groupId: targetGroupId,
        registrationId,
        memberName,
        memberPhone,
        gender,
        yearOfStudy,
        comfortLevel,
        experienceScore: resolvedScore,
        experienceTier: resolvedTier as any,
        roleInGroup: 'member',
        isManual: 1,
      });

      return jsonOk({ message: `${memberName} added to group.`, groupId: targetGroupId }, 201);
    }

    return jsonError('Unknown action.', 422);
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-groups POST]', err);
    return jsonError('Failed to process grouping action.', 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAdmin();
    await ensureMissionTables();
    const body = await req.json().catch(() => ({}));

    if (body.groupId) {
      const updates: Record<string, any> = {};
      if (body.isLocked !== undefined) updates.isLocked = body.isLocked ? 1 : 0;
      if (body.name !== undefined) updates.name = String(body.name).trim();
      await db
        .update(missionGroups)
        .set(updates)
        .where(eq(missionGroups.id, Number(body.groupId)));
      return jsonOk({ message: 'Group updated.' });
    }

    if (body.memberId) {
      const memberId = Number(body.memberId);
      const updates: Record<string, any> = { isManual: 1 };
      if (body.targetGroupId) updates.groupId = Number(body.targetGroupId);
      if (body.roleInGroup && ['leader', 'member'].includes(body.roleInGroup)) {
        updates.roleInGroup = body.roleInGroup;
      }
      await db
        .update(missionGroupMembers)
        .set(updates)
        .where(eq(missionGroupMembers.id, memberId));
      return jsonOk({ message: 'Member updated.' });
    }

    if (body.registrationId && body.groupingExcluded !== undefined) {
      await db
        .update(missionRegistrations)
        .set({ groupingExcluded: body.groupingExcluded ? 1 : 0 })
        .where(eq(missionRegistrations.id, Number(body.registrationId)));
      return jsonOk({ message: 'Registration grouping status updated.' });
    }

    return jsonError('No valid update target provided.', 422);
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-groups PATCH]', err);
    return jsonError('Failed to update group.', 500);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireAdmin();
    await ensureMissionTables();
    const memberId = Number(req.nextUrl.searchParams.get('memberId'));
    if (!memberId) {
      return jsonError('memberId is required.', 422);
    }

    const [member] = await db
      .select()
      .from(missionGroupMembers)
      .where(eq(missionGroupMembers.id, memberId))
      .limit(1);

    if (!member) {
      return jsonError('Member not found.', 404);
    }

    // Mark linked registration as excluded so auto-assign does not re-add them
    if (member.registrationId) {
      await db
        .update(missionRegistrations)
        .set({ groupingExcluded: 1 })
        .where(eq(missionRegistrations.id, member.registrationId));
    }

    await db.delete(missionGroupMembers).where(eq(missionGroupMembers.id, memberId));
    return jsonOk({ message: `${member.memberName} removed from door-to-door grouping.` });
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-groups DELETE]', err);
    return jsonError('Failed to remove member.', 500);
  }
}
