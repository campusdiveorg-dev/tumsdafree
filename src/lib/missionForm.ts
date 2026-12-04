import { pool, db } from '@/lib/db';
import { missionFormFields, missions } from '@/lib/schema';
import { asc, desc, eq } from 'drizzle-orm';

export type MissionFieldType =
  | 'text'
  | 'tel'
  | 'email'
  | 'number'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'checkbox';

export interface MissionFieldConfig {
  id?: number;
  fieldKey: string;
  section: string;
  label: string;
  fieldType: MissionFieldType;
  placeholder?: string | null;
  helperText?: string | null;
  options?: string[] | null;
  required: number; // 1 or 0
  enabled: number; // 1 or 0
  conditionalOnKey?: string | null;
  conditionalOnValue?: string | null;
  sortOrder: number;
}

export const DEFAULT_MISSION_FIELDS: Omit<MissionFieldConfig, 'id'>[] = [
  // ── 1. Personal Details ───────────────────────────────────────────────
  {
    fieldKey: 'full_name',
    section: '1. Personal Details',
    label: 'Full Name',
    fieldType: 'text',
    placeholder: 'e.g. Jane Wanjiku Mwangi',
    helperText: null,
    options: null,
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 10,
  },
  {
    fieldKey: 'phone',
    section: '1. Personal Details',
    label: 'Phone / WhatsApp Number',
    fieldType: 'tel',
    placeholder: 'e.g. 0712345678',
    helperText: 'We will use this number to add you to the Mission WhatsApp group.',
    options: null,
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 20,
  },
  {
    fieldKey: 'email',
    section: '1. Personal Details',
    label: 'Email Address',
    fieldType: 'email',
    placeholder: 'e.g. you@example.com (optional)',
    helperText: 'Optional',
    options: null,
    required: 0,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 30,
  },
  {
    fieldKey: 'gender',
    section: '1. Personal Details',
    label: 'Gender',
    fieldType: 'radio',
    placeholder: null,
    helperText: 'Needed for accommodation and grouping.',
    options: ['Male', 'Female'],
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 40,
  },
  {
    fieldKey: 'course',
    section: '1. Personal Details',
    label: 'Course',
    fieldType: 'text',
    placeholder: 'e.g. BSc. Computer Science',
    helperText: null,
    options: null,
    required: 0,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 50,
  },
  {
    fieldKey: 'year_of_study',
    section: '1. Personal Details',
    label: 'Year of Study',
    fieldType: 'select',
    placeholder: 'Select your year of study',
    helperText: 'Very important for grouping & logistics.',
    options: ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', '6th Year', 'Graduate', 'Alumni'],
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 60,
  },

  // ── 2. Mission Experience - For Door to Door Grouping ─────────────────
  {
    fieldKey: 'is_first_mission',
    section: '2. Mission Experience',
    label: 'Is this your first mission?',
    fieldType: 'radio',
    placeholder: null,
    helperText: 'Used for Door-to-Door evangelism grouping.',
    options: ['Yes', 'No'],
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 70,
  },
  {
    fieldKey: 'missions_attended_count',
    section: '2. Mission Experience',
    label: 'How many missions have you attended before?',
    fieldType: 'radio',
    placeholder: null,
    helperText: null,
    options: ['0', '1-2', '3-5', 'More than 5'],
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 80,
  },
  {
    fieldKey: 'done_door_to_door',
    section: '2. Mission Experience',
    label: 'Have you done door-to-door evangelism before?',
    fieldType: 'radio',
    placeholder: null,
    helperText: null,
    options: ['Yes', 'No'],
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 90,
  },
  {
    fieldKey: 'gospel_sharing_comfort',
    section: '2. Mission Experience',
    label: 'How comfortable are you sharing the Gospel one-on-one?',
    fieldType: 'radio',
    placeholder: null,
    helperText: null,
    options: ['Very comfortable', 'A bit shy', 'Not comfortable yet', 'I need training'],
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 100,
  },
  {
    fieldKey: 'led_someone_to_christ',
    section: '2. Mission Experience',
    label: 'Have you ever led someone to Christ before?',
    fieldType: 'radio',
    placeholder: null,
    helperText: null,
    options: ['Yes', 'No'],
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 110,
  },

  // ── 3. Logistics ──────────────────────────────────────────────────────
  {
    fieldKey: 'attend_mega_fundraiser',
    section: '3. Logistics',
    label: 'Will you attend the Mega Fundraiser on 6th Dec?',
    fieldType: 'radio',
    placeholder: null,
    helperText: null,
    options: ['Yes', 'No', 'Maybe'],
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 120,
  },
  {
    fieldKey: 'attend_mission_dec20',
    section: '3. Logistics',
    label: 'Will you attend the Mission on 20th Dec?',
    fieldType: 'radio',
    placeholder: null,
    helperText: null,
    options: ['Yes, Full Mission', 'Yes, Part of it', 'No'],
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 130,
  },
  {
    fieldKey: 'travel_from',
    section: '3. Logistics',
    label: 'Where will you travel from?',
    fieldType: 'text',
    placeholder: 'e.g. Nairobi, Mombasa, Kisumu...',
    helperText: 'For non-TUMSDArians (or if travelling from outside TUM).',
    options: null,
    required: 0,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 140,
  },
  {
    fieldKey: 'has_medical_condition',
    section: '3. Logistics',
    label: 'Do you have any medical condition we should know?',
    fieldType: 'radio',
    placeholder: null,
    helperText: null,
    options: ['No', 'Yes'],
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 150,
  },
  {
    fieldKey: 'medical_condition_details',
    section: '3. Logistics',
    label: 'If yes, please explain your medical condition',
    fieldType: 'textarea',
    placeholder: 'Describe any medical condition, medication, or special care needed...',
    helperText: 'Kept strictly confidential by the mission welfare team.',
    options: null,
    required: 0,
    enabled: 1,
    conditionalOnKey: 'has_medical_condition',
    conditionalOnValue: 'Yes',
    sortOrder: 155,
  },
  {
    fieldKey: 'dietary_restrictions',
    section: '3. Logistics',
    label: 'Allergies / Dietary restrictions',
    fieldType: 'radio',
    placeholder: null,
    helperText: null,
    options: ['None', 'Vegetarian', 'Other'],
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 160,
  },
  {
    fieldKey: 'dietary_other_details',
    section: '3. Logistics',
    label: 'Please specify your allergy or dietary restriction',
    fieldType: 'text',
    placeholder: 'e.g. Peanut allergy, lactose intolerant...',
    helperText: null,
    options: null,
    required: 0,
    enabled: 1,
    conditionalOnKey: 'dietary_restrictions',
    conditionalOnValue: 'Other',
    sortOrder: 165,
  },
  {
    fieldKey: 'emergency_contact',
    section: '3. Logistics',
    label: 'Emergency Contact Name + Phone',
    fieldType: 'text',
    placeholder: 'e.g. Mary Mwangi — 0722123456',
    helperText: 'Required for safety and welfare.',
    options: null,
    required: 1,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 170,
  },
  {
    fieldKey: 'tshirt_size',
    section: '3. Logistics',
    label: 'T-shirt Size',
    fieldType: 'radio',
    placeholder: null,
    helperText: 'Optional',
    options: ['S', 'M', 'L', 'XL', 'XXL'],
    required: 0,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 180,
  },

  // ── 4. Contribution & Commitment ──────────────────────────────────────
  {
    fieldKey: 'pledge_amount',
    section: '4. Contribution & Commitment',
    label: 'Pledge towards mission (KES)',
    fieldType: 'text',
    placeholder: 'e.g. 500 or 1000',
    helperText: 'Till No. 6397269 — Illyne Jill Odira. You can also pay now via M-Pesa STK Push below (optional).',
    options: null,
    required: 0,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 190,
  },
  {
    fieldKey: 'additional_notes',
    section: '4. Contribution & Commitment',
    label: 'Anything else we should know?',
    fieldType: 'textarea',
    placeholder: 'Questions, special skills (music, medical, media), or comments...',
    helperText: null,
    options: null,
    required: 0,
    enabled: 1,
    conditionalOnKey: null,
    conditionalOnValue: null,
    sortOrder: 200,
  },
];

let initPromise: Promise<void> | null = null;

export async function ensureMissionTables(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`mission_form_fields\` (
        \`id\`                   INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        \`field_key\`            VARCHAR(100) NOT NULL,
        \`section\`              VARCHAR(120) NOT NULL,
        \`label\`                VARCHAR(255) NOT NULL,
        \`field_type\`           ENUM('text','tel','email','number','textarea','select','radio','checkbox') NOT NULL,
        \`placeholder\`          VARCHAR(255) NULL,
        \`helper_text\`          VARCHAR(500) NULL,
        \`options\`              JSON NULL,
        \`required\`             TINYINT NOT NULL DEFAULT 0,
        \`enabled\`              TINYINT NOT NULL DEFAULT 1,
        \`conditional_on_key\`   VARCHAR(100) NULL,
        \`conditional_on_value\` VARCHAR(100) NULL,
        \`sort_order\`           INT NOT NULL DEFAULT 0,
        \`created_at\`           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\`           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY \`uq_mission_field_key\` (\`field_key\`)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`mission_registrations\` (
        \`id\`                        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        \`mission_id\`                INT UNSIGNED NULL,
        \`mission_title\`             VARCHAR(200) NULL,
        \`full_name\`                 VARCHAR(150) NOT NULL,
        \`phone\`                     VARCHAR(30) NOT NULL,
        \`email\`                     VARCHAR(150) NULL,
        \`gender\`                    VARCHAR(30) NULL,
        \`year_of_study\`             VARCHAR(60) NULL,
        \`tshirt_size\`               VARCHAR(20) NULL,
        \`responses\`                 JSON NOT NULL,
        \`pledge_amount\`             VARCHAR(100) NULL,
        \`payment_status\`            ENUM('none','pending','completed','failed') NOT NULL DEFAULT 'none',
        \`payment_amount\`            DECIMAL(10,2) NULL,
        \`mpesa_checkout_request_id\` VARCHAR(100) NULL,
        \`mpesa_receipt_number\`      VARCHAR(50) NULL,
        \`grouping_excluded\`         TINYINT NOT NULL DEFAULT 0,
        \`created_at\`                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\`                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // Ensure grouping_excluded column exists on already-created tables
    const [exclCols]: any = await pool.query(
      `SHOW COLUMNS FROM \`mission_registrations\` LIKE 'grouping_excluded'`
    );
    if (!Array.isArray(exclCols) || exclCols.length === 0) {
      await pool.query(
        `ALTER TABLE \`mission_registrations\` ADD COLUMN \`grouping_excluded\` TINYINT NOT NULL DEFAULT 0`
      );
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`mission_groups\` (
        \`id\`           INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        \`mission_id\`   INT UNSIGNED NULL,
        \`group_number\` INT NOT NULL,
        \`name\`         VARCHAR(120) NOT NULL,
        \`is_locked\`    TINYINT NOT NULL DEFAULT 0,
        \`created_at\`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`mission_group_members\` (
        \`id\`               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        \`group_id\`         INT UNSIGNED NOT NULL,
        \`registration_id\`  BIGINT UNSIGNED NULL,
        \`member_name\`      VARCHAR(150) NOT NULL,
        \`member_phone\`     VARCHAR(30) NOT NULL,
        \`gender\`           VARCHAR(30) NULL,
        \`year_of_study\`    VARCHAR(60) NULL,
        \`comfort_level\`    VARCHAR(80) NULL,
        \`experience_score\` INT NOT NULL DEFAULT 0,
        \`experience_tier\`  ENUM('leader','intermediate','new') NOT NULL DEFAULT 'new',
        \`role_in_group\`    ENUM('leader','member') NOT NULL DEFAULT 'member',
        \`is_manual\`        TINYINT NOT NULL DEFAULT 0,
        \`created_at\`       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\`       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_mgm_group\` FOREIGN KEY (\`group_id\`) REFERENCES \`mission_groups\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_mgm_registration\` FOREIGN KEY (\`registration_id\`) REFERENCES \`mission_registrations\` (\`id\`) ON DELETE CASCADE
      )
    `);

    // Handle legacy mission_registrations table if it exists without `phone`
    const [phoneCols]: any = await pool.query(
      `SHOW COLUMNS FROM \`mission_registrations\` LIKE 'phone'`
    );
    if (!Array.isArray(phoneCols) || phoneCols.length === 0) {
      const [countRows]: any = await pool.query(
        `SELECT COUNT(*) AS cnt FROM \`mission_registrations\``
      );
      const rowCount = Number(countRows?.[0]?.cnt || 0);
      if (rowCount === 0) {
        await pool.query(`DROP TABLE \`mission_registrations\``);
        await pool.query(`
          CREATE TABLE \`mission_registrations\` (
            \`id\`                        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            \`mission_id\`                INT UNSIGNED NULL,
            \`mission_title\`             VARCHAR(200) NULL,
            \`full_name\`                 VARCHAR(150) NOT NULL,
            \`phone\`                     VARCHAR(30) NOT NULL,
            \`email\`                     VARCHAR(150) NULL,
            \`gender\`                    VARCHAR(30) NULL,
            \`year_of_study\`             VARCHAR(60) NULL,
            \`tshirt_size\`               VARCHAR(20) NULL,
            \`responses\`                 JSON NOT NULL,
            \`pledge_amount\`             VARCHAR(100) NULL,
            \`payment_status\`            ENUM('none','pending','completed','failed') NOT NULL DEFAULT 'none',
            \`payment_amount\`            DECIMAL(10,2) NULL,
            \`mpesa_checkout_request_id\` VARCHAR(100) NULL,
            \`mpesa_receipt_number\`      VARCHAR(50) NULL,
            \`created_at\`                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            \`updated_at\`                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
          )
        `);
      } else {
        await pool.query(`
          ALTER TABLE \`mission_registrations\`
          ADD COLUMN \`phone\` VARCHAR(30) NOT NULL DEFAULT '',
          ADD COLUMN \`email\` VARCHAR(150) NULL,
          ADD COLUMN \`gender\` VARCHAR(30) NULL,
          ADD COLUMN \`year_of_study\` VARCHAR(60) NULL,
          ADD COLUMN \`tshirt_size\` VARCHAR(20) NULL,
          ADD COLUMN \`responses\` JSON NULL,
          ADD COLUMN \`pledge_amount\` VARCHAR(100) NULL,
          ADD COLUMN \`payment_status\` ENUM('none','pending','completed','failed') NOT NULL DEFAULT 'none',
          ADD COLUMN \`payment_amount\` DECIMAL(10,2) NULL,
          ADD COLUMN \`mpesa_checkout_request_id\` VARCHAR(100) NULL,
          ADD COLUMN \`mpesa_receipt_number\` VARCHAR(50) NULL
        `);
      }
    }

    const existing = await db.select({ id: missionFormFields.id }).from(missionFormFields).limit(1);
    if (existing.length === 0) {
      for (const field of DEFAULT_MISSION_FIELDS) {
        await db.insert(missionFormFields).values({
          fieldKey: field.fieldKey,
          section: field.section,
          label: field.label,
          fieldType: field.fieldType,
          placeholder: field.placeholder ?? null,
          helperText: field.helperText ?? null,
          options: field.options ?? null,
          required: field.required,
          enabled: field.enabled,
          conditionalOnKey: field.conditionalOnKey ?? null,
          conditionalOnValue: field.conditionalOnValue ?? null,
          sortOrder: field.sortOrder,
        });
      }
    }
  })().catch((err) => {
    initPromise = null;
    throw err;
  });

  return initPromise;
}

export async function getActiveFormFields(): Promise<MissionFieldConfig[]> {
  await ensureMissionTables();
  const rows = await db
    .select()
    .from(missionFormFields)
    .orderBy(asc(missionFormFields.sortOrder), asc(missionFormFields.id));
  return rows.map((r) => ({
    id: r.id,
    fieldKey: r.fieldKey,
    section: r.section,
    label: r.label,
    fieldType: r.fieldType as MissionFieldType,
    placeholder: r.placeholder,
    helperText: r.helperText,
    options: Array.isArray(r.options) ? r.options : null,
    required: r.required,
    enabled: r.enabled,
    conditionalOnKey: r.conditionalOnKey,
    conditionalOnValue: r.conditionalOnValue,
    sortOrder: r.sortOrder,
  }));
}

export const DEFAULT_MISSION_WHATSAPP_URL =
  'https://chat.whatsapp.com/ERajj9Mch3m4tZLglLY8fR?s=sw&p=a&iam=2';

export interface CurrentMissionInfo {
  id: number;
  title: string;
  themeText: string | null;
  themeVerse: string | null;
  startDate: string | null;
  endDate: string | null;
  whatsappLink: string | null;
}

export async function getCurrentMission(): Promise<CurrentMissionInfo | null> {
  try {
    const upcoming = await db
      .select()
      .from(missions)
      .where(eq(missions.isUpcoming, 1))
      .orderBy(asc(missions.sortOrder), desc(missions.id))
      .limit(1);
    const row = upcoming[0];
    if (row) {
      return {
        id: row.id,
        title: row.title,
        themeText: row.themeText,
        themeVerse: row.themeVerse,
        startDate: row.startDate,
        endDate: row.endDate,
        whatsappLink: row.whatsappLink,
      };
    }
    const latest = await db.select().from(missions).orderBy(desc(missions.id)).limit(1);
    if (!latest[0]) return null;
    const m = latest[0];
    return {
      id: m.id,
      title: m.title,
      themeText: m.themeText,
      themeVerse: m.themeVerse,
      startDate: m.startDate,
      endDate: m.endDate,
      whatsappLink: m.whatsappLink,
    };
  } catch {
    return null;
  }
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendMissionRegistrationEmail(params: {
  registrationId: number;
  fullName: string;
  phone: string;
  fields: MissionFieldConfig[];
  responses: Record<string, unknown>;
  whatsappLink?: string | null;
  paymentInfo?: { amount?: number; status?: string; checkoutRequestId?: string } | null;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn('[Mission Email] RESEND_API_KEY not configured, skipping email notification.');
    return;
  }

  const toEmail = process.env.MISSION_NOTIFY_EMAIL || 'kasyokidenis65@gmail.com';
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'TUMSDA Church <noreply@tumsdachurch.org>';
  const whatsappUrl = params.whatsappLink || DEFAULT_MISSION_WHATSAPP_URL;

  const rowsHtml = params.fields
    .filter((f) => {
      const v = params.responses[f.fieldKey];
      return v !== undefined && v !== null && String(v).trim() !== '';
    })
    .map((f) => {
      const val = Array.isArray(params.responses[f.fieldKey])
        ? (params.responses[f.fieldKey] as unknown[]).join(', ')
        : params.responses[f.fieldKey];
      return `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-weight:600;color:#374151;width:42%;vertical-align:top;">${escapeHtml(f.label)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;color:#111827;vertical-align:top;">${escapeHtml(val)}</td>
        </tr>
      `;
    })
    .join('');

  const paymentBanner =
    params.paymentInfo && params.paymentInfo.amount
      ? `<div style="margin:16px 0;padding:12px 16px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;color:#065f46;">
           <strong>M-Pesa STK Push Initiated:</strong> KES ${escapeHtml(params.paymentInfo.amount)} (${escapeHtml(params.paymentInfo.status || 'pending')})
         </div>`
      : '';

  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:640px;margin:0 auto;padding:20px;background:#f8fafc;">
      <div style="background:#0b5ed7;color:#ffffff;padding:20px 24px;border-radius:12px 12px 0 0;">
        <h2 style="margin:0;font-size:20px;">New Mission Registration #${params.registrationId}</h2>
        <p style="margin:6px 0 0;opacity:0.92;font-size:14px;">${escapeHtml(params.fullName)} &bull; ${escapeHtml(params.phone)}</p>
      </div>
      <div style="background:#ffffff;padding:20px 24px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 12px 12px;">
        ${paymentBanner}
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${rowsHtml}
        </table>
        <p style="margin:20px 0 0;font-size:12px;color:#64748b;">
          Submitted via TUMSDA Mission Registration Form. View &amp; export all responses in the TUMSDA Admin Portal.
        </p>
      </div>
    </div>
  `;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: toEmail,
        subject: `New Mission Registration: ${params.fullName} (${params.phone})`,
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error('[Mission Email] Resend API error:', res.status, errText);
    }

    // Also send confirmation email to the registrant if they provided an email address
    const registrantEmail = String(params.responses.email || '').trim();
    if (registrantEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registrantEmail)) {
      const confirmRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [registrantEmail],
          reply_to: toEmail,
          subject: 'TUMSDA Mission Registration Confirmed',
          html: `
            <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;padding:20px;background:#f8fafc;">
              <div style="background:#0b5ed7;color:#ffffff;padding:20px 24px;border-radius:12px 12px 0 0;">
                <h2 style="margin:0;font-size:20px;">TUMSDA Mission Registration</h2>
              </div>
              <div style="background:#ffffff;padding:22px 24px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 12px 12px;">
                <p style="font-size:15px;color:#111827;line-height:1.55;margin:0 0 16px;">
                  Thank you <strong>${escapeHtml(params.fullName)}</strong>, you have been registered. Please join the Mission WhatsApp group using the button below:
                </p>
                <div style="margin:0 0 18px;">
                  <a href="${escapeHtml(whatsappUrl)}" style="display:inline-block;background:#16a34a;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 20px;border-radius:8px;">
                    Join Mission WhatsApp Group
                  </a>
                </div>
                <p style="font-size:13px;color:#475569;margin:0 0 10px;">
                  Or copy this link: <a href="${escapeHtml(whatsappUrl)}" style="color:#0b5ed7;">${escapeHtml(whatsappUrl)}</a>
                </p>
                <p style="font-size:13px;color:#475569;margin:0;">
                  Registration Reference: <strong>#${params.registrationId}</strong><br/>
                  Till No. for Pledge/Merchandise: <strong>6397269 — Illyne Jill Odira</strong>
                </p>
              </div>
            </div>
          `,
        }),
      });
      if (!confirmRes.ok) {
        const errText = await confirmRes.text().catch(() => '');
        console.error('[Mission Confirm Email] Resend API error:', confirmRes.status, errText);
      }
    }
  } catch (err) {
    console.error('[Mission Email] Failed to send notification:', err);
  }
}
