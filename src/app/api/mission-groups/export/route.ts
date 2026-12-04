import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { missionGroups, missionGroupMembers } from '@/lib/schema';
import { jsonError } from '@/lib/response';
import { requireAdmin } from '@/lib/auth';
import { ensureMissionTables } from '@/lib/missionForm';
import { asc } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

function csvEscape(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET() {
  try {
    await requireAdmin();
    await ensureMissionTables();

    const [groups, members] = await Promise.all([
      db.select().from(missionGroups).orderBy(asc(missionGroups.groupNumber), asc(missionGroups.id)),
      db.select().from(missionGroupMembers).orderBy(asc(missionGroupMembers.id)),
    ]);

    const headers = [
      'Group',
      'Member Name',
      'Phone / WhatsApp',
      'Role in Group',
      'Gender',
      'Year of Study',
      'Experience Tier',
      'Gospel Sharing Comfort',
      'Manual Entry',
    ];

    const lines: string[] = [headers.map(csvEscape).join(',')];

    for (const g of groups) {
      const gMembers = members
        .filter((m) => m.groupId === g.id)
        .sort((a, b) => {
          if (a.roleInGroup === 'leader' && b.roleInGroup !== 'leader') return -1;
          if (b.roleInGroup === 'leader' && a.roleInGroup !== 'leader') return 1;
          return b.experienceScore - a.experienceScore;
        });

      for (const m of gMembers) {
        lines.push(
          [
            g.name,
            m.memberName,
            m.memberPhone,
            m.roleInGroup === 'leader' ? 'Leader' : 'Member',
            m.gender || '',
            m.yearOfStudy || '',
            m.experienceTier,
            m.comfortLevel || '',
            m.isManual ? 'Yes' : 'No',
          ]
            .map(csvEscape)
            .join(',')
        );
      }
    }

    const csvBody = '\uFEFF' + lines.join('\r\n');
    const dateStamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(csvBody, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="tumsda-door-to-door-groups-${dateStamp}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-groups/export GET]', err);
    return jsonError('Failed to export groups.', 500);
  }
}
