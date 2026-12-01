import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { missionFormFields } from '@/lib/schema';
import { jsonOk, jsonError } from '@/lib/response';
import { requireAdmin } from '@/lib/auth';
import { ensureMissionTables, getActiveFormFields } from '@/lib/missionForm';
import { eq } from 'drizzle-orm';

function toFieldKey(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80) || `field_${Date.now()}`;
}

export async function GET(req: NextRequest) {
  try {
    const includeDisabled = req.nextUrl.searchParams.get('all') === '1';
    if (includeDisabled) {
      await requireAdmin();
    }
    const allFields = await getActiveFormFields();
    const fields = includeDisabled ? allFields : allFields.filter((f) => f.enabled === 1);
    return jsonOk({ fields });
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-form/fields GET]', err);
    return jsonError('Failed to load form fields.', 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    await ensureMissionTables();
    const body = await req.json().catch(() => ({}));

    const label = String(body.label || '').trim();
    const section = String(body.section || '1. Personal Details').trim();
    const fieldType = String(body.fieldType || 'text').trim();

    if (!label) {
      return jsonError('Field label is required.', 422);
    }

    const validTypes = ['text', 'tel', 'email', 'number', 'textarea', 'select', 'radio', 'checkbox'];
    if (!validTypes.includes(fieldType)) {
      return jsonError('Invalid field type.', 422);
    }

    let fieldKey = body.fieldKey ? toFieldKey(String(body.fieldKey)) : toFieldKey(label);
    const existing = await db
      .select({ id: missionFormFields.id })
      .from(missionFormFields)
      .where(eq(missionFormFields.fieldKey, fieldKey))
      .limit(1);
    if (existing.length > 0) {
      fieldKey = `${fieldKey}_${Date.now().toString().slice(-4)}`;
    }

    const options = Array.isArray(body.options)
      ? body.options.map((o: unknown) => String(o).trim()).filter(Boolean)
      : typeof body.options === 'string'
        ? body.options.split(',').map((o: string) => o.trim()).filter(Boolean)
        : null;

    const [inserted] = await db.insert(missionFormFields).values({
      fieldKey,
      section,
      label,
      fieldType: fieldType as any,
      placeholder: body.placeholder ? String(body.placeholder).trim() : null,
      helperText: body.helperText ? String(body.helperText).trim() : null,
      options: options && options.length > 0 ? options : null,
      required: body.required ? 1 : 0,
      enabled: body.enabled === 0 || body.enabled === false ? 0 : 1,
      conditionalOnKey: body.conditionalOnKey ? String(body.conditionalOnKey).trim() : null,
      conditionalOnValue: body.conditionalOnValue ? String(body.conditionalOnValue).trim() : null,
      sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : 250,
    });

    return jsonOk({ id: inserted.insertId, fieldKey, message: 'Field added.' }, 201);
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-form/fields POST]', err);
    return jsonError('Failed to add field.', 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAdmin();
    await ensureMissionTables();
    const body = await req.json().catch(() => ({}));
    const id = Number(body.id);

    if (!id) {
      return jsonError('Field id is required.', 422);
    }

    const updates: Record<string, any> = {};
    if (body.label !== undefined) updates.label = String(body.label).trim();
    if (body.section !== undefined) updates.section = String(body.section).trim();
    if (body.fieldType !== undefined) updates.fieldType = String(body.fieldType).trim();
    if (body.placeholder !== undefined) updates.placeholder = body.placeholder ? String(body.placeholder).trim() : null;
    if (body.helperText !== undefined) updates.helperText = body.helperText ? String(body.helperText).trim() : null;
    if (body.required !== undefined) updates.required = body.required ? 1 : 0;
    if (body.enabled !== undefined) updates.enabled = body.enabled ? 1 : 0;
    if (body.sortOrder !== undefined) updates.sortOrder = Number(body.sortOrder) || 0;
    if (body.conditionalOnKey !== undefined) {
      updates.conditionalOnKey = body.conditionalOnKey ? String(body.conditionalOnKey).trim() : null;
    }
    if (body.conditionalOnValue !== undefined) {
      updates.conditionalOnValue = body.conditionalOnValue ? String(body.conditionalOnValue).trim() : null;
    }
    if (body.options !== undefined) {
      const opts = Array.isArray(body.options)
        ? body.options.map((o: unknown) => String(o).trim()).filter(Boolean)
        : typeof body.options === 'string'
          ? body.options.split(',').map((o: string) => o.trim()).filter(Boolean)
          : null;
      updates.options = opts && opts.length > 0 ? opts : null;
    }

    await db.update(missionFormFields).set(updates).where(eq(missionFormFields.id, id));
    return jsonOk({ message: 'Field updated.' });
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-form/fields PATCH]', err);
    return jsonError('Failed to update field.', 500);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireAdmin();
    await ensureMissionTables();
    const id = Number(req.nextUrl.searchParams.get('id'));
    if (!id) {
      return jsonError('Field id is required.', 422);
    }
    await db.delete(missionFormFields).where(eq(missionFormFields.id, id));
    return jsonOk({ message: 'Field deleted.' });
  } catch (err: any) {
    if (err.message === 'UNAUTHORIZED') return jsonError('Unauthorized', 401);
    if (err.message === 'FORBIDDEN') return jsonError('Forbidden', 403);
    console.error('[mission-form/fields DELETE]', err);
    return jsonError('Failed to delete field.', 500);
  }
}
