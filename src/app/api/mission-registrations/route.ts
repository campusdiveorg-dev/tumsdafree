import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { missionRegistrations } from '@/lib/schema';
import { jsonOk, jsonError } from '@/lib/response';
import { requireAdmin } from '@/lib/auth';
import {
  ensureMissionTables,
  getActiveFormFields,
  getCurrentMission,
  sendMissionRegistrationEmail,
} from '@/lib/missionForm';
import { autoAssignUnassignedGroups } from '@/lib/missionGrouping';
import { desc, eq } from 'drizzle-orm';

export async function GET() {
  try {
    await requireAdmin();
    await ensureMissionTables();

    const [registrations, fields] = await Promise.all([
      db.select().from(missionRegistrations).orderBy(desc(missionRegistrations.createdAt)),
      getActiveFormFields(),
    ]);

    return jsonOk({ registrations, fields });
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-registrations GET]', err);
    return jsonError('Failed to load registrations.', 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureMissionTables();
    const body = await req.json().catch(() => ({}));
    const rawResponses: Record<string, unknown> =
      body.responses && typeof body.responses === 'object' ? body.responses : body;

    const allFields = await getActiveFormFields();
    const enabledFields = allFields.filter((f) => f.enabled === 1);

    // Validate required enabled fields (respecting conditional visibility)
    for (const field of enabledFields) {
      if (field.conditionalOnKey && field.conditionalOnValue) {
        const parentVal = rawResponses[field.conditionalOnKey];
        if (String(parentVal ?? '') !== field.conditionalOnValue) {
          continue;
        }
      }

      if (field.required === 1) {
        const val = rawResponses[field.fieldKey];
        const isEmpty =
          val === undefined ||
          val === null ||
          (Array.isArray(val) ? val.length === 0 : String(val).trim() === '');
        if (isEmpty) {
          return jsonError(`Please fill in: ${field.label}`, 422);
        }
      }
    }

    const fullName = String(rawResponses.full_name || '').trim();
    const phone = String(rawResponses.phone || '').trim();
    if (!fullName || !phone) {
      return jsonError('Full Name and Phone / WhatsApp Number are required.', 422);
    }

    const cleanResponses: Record<string, unknown> = {};
    for (const field of enabledFields) {
      if (rawResponses[field.fieldKey] !== undefined) {
        cleanResponses[field.fieldKey] = rawResponses[field.fieldKey];
      }
    }

    const paymentStatus = ['none', 'pending', 'completed', 'failed'].includes(body.paymentStatus)
      ? body.paymentStatus
      : 'none';
    const paymentAmount =
      body.paymentAmount !== undefined && body.paymentAmount !== null && Number(body.paymentAmount) > 0
        ? String(Math.round(Number(body.paymentAmount)))
        : null;
    const mpesaCheckoutRequestId = body.mpesaCheckoutRequestId
      ? String(body.mpesaCheckoutRequestId).trim()
      : null;

    const currentMission =
      body.missionId || body.missionTitle ? null : await getCurrentMission();
    const resolvedMissionId = body.missionId ? Number(body.missionId) : (currentMission?.id ?? null);
    const resolvedMissionTitle = body.missionTitle
      ? String(body.missionTitle).trim()
      : (currentMission?.title ?? null);

    const [inserted] = await db.insert(missionRegistrations).values({
      missionId: resolvedMissionId,
      missionTitle: resolvedMissionTitle,
      fullName,
      phone,
      email: rawResponses.email ? String(rawResponses.email).trim() : null,
      gender: rawResponses.gender ? String(rawResponses.gender).trim() : null,
      yearOfStudy: rawResponses.year_of_study ? String(rawResponses.year_of_study).trim() : null,
      tshirtSize: rawResponses.tshirt_size ? String(rawResponses.tshirt_size).trim() : null,
      pledgeAmount: rawResponses.pledge_amount ? String(rawResponses.pledge_amount).trim() : null,
      responses: cleanResponses,
      paymentStatus: paymentStatus as any,
      paymentAmount,
      mpesaCheckoutRequestId,
    });

    const registrationId = Number(inserted.insertId);

    // Automatically assign new registrant into a balanced Door-to-Door group of 3 (admin-only)
    try {
      await autoAssignUnassignedGroups();
    } catch (grpErr) {
      console.error('[mission-registrations POST] auto-grouping warning:', grpErr);
    }

    // Send email notification via Resend (non-blocking failure)
    await sendMissionRegistrationEmail({
      registrationId,
      fullName,
      phone,
      fields: enabledFields,
      responses: cleanResponses,
      whatsappLink: currentMission?.whatsappLink || null,
      paymentInfo: paymentAmount
        ? {
            amount: Number(paymentAmount),
            status: paymentStatus,
            checkoutRequestId: mpesaCheckoutRequestId || undefined,
          }
        : null,
    });

    return jsonOk(
      {
        id: registrationId,
        fullName,
        message: `Thank you ${fullName}, you have been registered. We will add you to the Mission WhatsApp group.`,
      },
      201
    );
  } catch (err: any) {
    console.error('[mission-registrations POST]', err);
    return jsonError('Failed to submit registration. Please try again.', 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureMissionTables();
    const body = await req.json().catch(() => ({}));
    const id = Number(body.id);
    if (!id) {
      return jsonError('Registration id is required.', 422);
    }

    const updates: Record<string, any> = {};
    if (['none', 'pending', 'completed', 'failed'].includes(body.paymentStatus)) {
      updates.paymentStatus = body.paymentStatus;
    }
    if (body.paymentAmount !== undefined && Number(body.paymentAmount) > 0) {
      updates.paymentAmount = String(Math.round(Number(body.paymentAmount)));
    }
    if (body.mpesaCheckoutRequestId) {
      updates.mpesaCheckoutRequestId = String(body.mpesaCheckoutRequestId).trim();
    }
    if (body.mpesaReceiptNumber) {
      updates.mpesaReceiptNumber = String(body.mpesaReceiptNumber).trim();
    }

    if (Object.keys(updates).length === 0) {
      return jsonError('No valid fields to update.', 422);
    }

    await db.update(missionRegistrations).set(updates).where(eq(missionRegistrations.id, id));
    return jsonOk({ message: 'Registration payment updated.' });
  } catch (err: any) {
    console.error('[mission-registrations PATCH]', err);
    return jsonError('Failed to update registration.', 500);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireAdmin();
    await ensureMissionTables();
    const id = Number(req.nextUrl.searchParams.get('id'));
    if (!id) {
      return jsonError('Registration id is required.', 422);
    }
    await db.delete(missionRegistrations).where(eq(missionRegistrations.id, id));
    return jsonOk({ message: 'Registration deleted.' });
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-registrations DELETE]', err);
    return jsonError('Failed to delete registration.', 500);
  }
}
