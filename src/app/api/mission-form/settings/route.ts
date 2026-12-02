import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { missions } from '@/lib/schema';
import { jsonOk, jsonError } from '@/lib/response';
import { requireAdmin } from '@/lib/auth';
import { DEFAULT_MISSION_WHATSAPP_URL, getCurrentMission } from '@/lib/missionForm';
import { eq } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    const current = await getCurrentMission();
    return jsonOk({
      mission: current || {
        id: null,
        title: 'BALAGA MISSION 26',
        startDate: '2026-12-20',
        endDate: '2027-01-02',
        whatsappLink: DEFAULT_MISSION_WHATSAPP_URL,
      },
    });
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-form/settings GET]', err);
    return jsonError('Failed to load mission settings.', 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json().catch(() => ({}));
    const title = String(body.title || 'BALAGA MISSION 26').trim();
    const startDate = body.startDate ? String(body.startDate).slice(0, 10) : '2026-12-20';
    const endDate = body.endDate ? String(body.endDate).slice(0, 10) : '2027-01-02';
    const whatsappLink = body.whatsappLink ? String(body.whatsappLink).trim() : DEFAULT_MISSION_WHATSAPP_URL;

    const current = await getCurrentMission();
    if (current?.id) {
      await db
        .update(missions)
        .set({
          title,
          startDate,
          endDate,
          whatsappLink,
          isUpcoming: 1,
        })
        .where(eq(missions.id, current.id));
      return jsonOk({ message: 'Mission countdown updated.', id: current.id });
    } else {
      const [inserted] = await db.insert(missions).values({
        title,
        startDate,
        endDate,
        whatsappLink,
        isUpcoming: 1,
        sortOrder: 0,
      });
      return jsonOk({ message: 'Mission countdown created.', id: Number(inserted.insertId) });
    }
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-form/settings PATCH]', err);
    return jsonError('Failed to update mission settings.', 500);
  }
}
