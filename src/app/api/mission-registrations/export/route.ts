import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { missionRegistrations } from '@/lib/schema';
import { jsonError } from '@/lib/response';
import { requireAdmin } from '@/lib/auth';
import { ensureMissionTables, getActiveFormFields } from '@/lib/missionForm';
import { desc } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

function csvEscape(val: unknown): string {
  const str = Array.isArray(val) ? val.join('; ') : String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET() {
  try {
    await requireAdmin();
    await ensureMissionTables();

    const [registrations, fields] = await Promise.all([
      db.select().from(missionRegistrations).orderBy(desc(missionRegistrations.createdAt)),
      getActiveFormFields(),
    ]);

    const headers = [
      'ID',
      'Mission',
      'Submitted At',
      ...fields.map((f) => f.label),
      'Payment Status',
      'Payment Amount (KES)',
      'M-Pesa Receipt / Checkout ID',
    ];

    const lines: string[] = [headers.map(csvEscape).join(',')];

    for (const reg of registrations) {
      const resp = (reg.responses || {}) as Record<string, unknown>;
      const row = [
        reg.id,
        reg.missionTitle || '',
        reg.createdAt,
        ...fields.map((f) => resp[f.fieldKey] ?? ''),
        reg.paymentStatus,
        reg.paymentAmount ?? '',
        reg.mpesaReceiptNumber || reg.mpesaCheckoutRequestId || '',
      ];
      lines.push(row.map(csvEscape).join(','));
    }

    const csvBody = '\uFEFF' + lines.join('\r\n');
    const dateStamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(csvBody, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="tumsda-mission-registrations-${dateStamp}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-registrations/export GET]', err);
    return jsonError('Failed to export registrations.', 500);
  }
}
