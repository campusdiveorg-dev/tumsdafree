import {
  mysqlTable,
  bigint,
  varchar,
  text,
  mysqlEnum,
  tinyint,
  datetime,
  int,
  date,
  decimal,
  json,
  uniqueIndex,
  foreignKey,
} from 'drizzle-orm/mysql-core';
import { sql } from 'drizzle-orm';

// ── USERS ─────────────────────────────────────────────────────────────
export const users = mysqlTable(
  'users',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).primaryKey().autoincrement(),
    name: varchar('name', { length: 150 }).notNull(),
    email: varchar('email', { length: 150 }).notNull(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    role: mysqlEnum('role', ['admin', 'member']).default('member').notNull(),
    isActive: tinyint('is_active').default(1).notNull(),
    createdAt: datetime('created_at', { mode: 'string' })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: datetime('updated_at', { mode: 'string' })
      .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (t) => ({
    uqUsersEmail: uniqueIndex('uq_users_email').on(t.email),
  })
);

// ── DEPARTMENTS & MINISTRIES ──────────────────────────────────────────
export const departmentsMinistries = mysqlTable('departments_ministries', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  type: mysqlEnum('type', ['department', 'ministry']).notNull(),
  name: varchar('name', { length: 150 }).notNull(),
  description: text('description'),
  scriptureQuote: text('scripture_quote'),
  scriptureReference: varchar('scripture_reference', { length: 100 }),
  externalLink: varchar('external_link', { length: 255 }),
  sortOrder: int('sort_order').default(0).notNull(),
  cloudinaryPublicId: varchar('cloudinary_public_id', { length: 255 }),
  cloudinarySecureUrl: varchar('cloudinary_secure_url', { length: 500 }),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

// ── LEADERSHIP ────────────────────────────────────────────────────────
export const leadership = mysqlTable('leadership', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  name: varchar('name', { length: 150 }).notNull(),
  position: varchar('position', { length: 150 }).notNull(),
  photoPath: varchar('photo_path', { length: 255 }),
  cloudinaryPublicId: varchar('cloudinary_public_id', { length: 255 }),
  cloudinarySecureUrl: varchar('cloudinary_secure_url', { length: 500 }),
  statement: text('statement'),
  sortOrder: int('sort_order').default(0).notNull(),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

// ── SERMONS ───────────────────────────────────────────────────────────
export const sermons = mysqlTable('sermons', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  title: varchar('title', { length: 200 }).notNull(),
  youtubeUrl: varchar('youtube_url', { length: 255 }).notNull(),
  description: text('description'),
  isFeatured: tinyint('is_featured').default(0).notNull(),
  publishedAt: date('published_at', { mode: 'string' }),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

// ── EVENTS ────────────────────────────────────────────────────────────
export const events = mysqlTable('events', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  title: varchar('title', { length: 200 }).notNull(),
  eventDate: date('event_date', { mode: 'string' }).notNull(),
  facilitator: varchar('facilitator', { length: 150 }),
  description: text('description'),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

// ── WEEKLY MEETINGS ───────────────────────────────────────────────────
export const weeklyMeetings = mysqlTable('weekly_meetings', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  dayOfWeek: mysqlEnum('day_of_week', [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ]).notNull(),
  timeRange: varchar('time_range', { length: 50 }).notNull(),
  programName: varchar('program_name', { length: 150 }).notNull(),
  sortOrder: int('sort_order').default(0).notNull(),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

// ── RESOURCES ─────────────────────────────────────────────────────────
export const resources = mysqlTable('resources', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  title: varchar('title', { length: 150 }).notNull(),
  description: text('description'),
  iconPath: varchar('icon_path', { length: 255 }),
  cloudinaryPublicId: varchar('cloudinary_public_id', { length: 255 }),
  cloudinarySecureUrl: varchar('cloudinary_secure_url', { length: 500 }),
  linkUrl: varchar('link_url', { length: 255 }).notNull(),
  category: varchar('category', { length: 100 }),
  sortOrder: int('sort_order').default(0).notNull(),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

// ── MISSIONS ──────────────────────────────────────────────────────────
export const missions = mysqlTable('missions', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  title: varchar('title', { length: 200 }).notNull(),
  themeText: varchar('theme_text', { length: 200 }),
  themeVerse: varchar('theme_verse', { length: 100 }),
  themeSong: varchar('theme_song', { length: 100 }),
  startDate: date('start_date', { mode: 'string' }),
  endDate: date('end_date', { mode: 'string' }),
  description: text('description'),
  isUpcoming: tinyint('is_upcoming').default(0).notNull(),
  whatsappLink: varchar('whatsapp_link', { length: 500 }),
  sortOrder: int('sort_order').default(0).notNull(),
  cloudinaryPublicId: varchar('cloudinary_public_id', { length: 255 }),
  cloudinarySecureUrl: varchar('cloudinary_secure_url', { length: 500 }),
  chairName: varchar('chair_name', { length: 150 }),
  chairTitle: varchar('chair_title', { length: 150 }),
  chairMessage: text('chair_message'),
  chairCloudinaryPublicId: varchar('chair_cloudinary_public_id', { length: 255 }),
  chairCloudinarySecureUrl: varchar('chair_cloudinary_secure_url', { length: 500 }),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

// ── PAYMENTS ──────────────────────────────────────────────────────────
export const payments = mysqlTable(
  'payments',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).primaryKey().autoincrement(),
    userId: bigint('user_id', { mode: 'number', unsigned: true }),
    payerName: varchar('payer_name', { length: 150 }),
    phoneNumber: varchar('phone_number', { length: 20 }).notNull(),
    amount: decimal('amount', { precision: 10, scale: 2 }).notNull(),
    purpose: mysqlEnum('purpose', ['tithe', 'offering', 'mission_support', 'other']).notNull(),
    status: mysqlEnum('status', ['pending', 'completed', 'failed', 'cancelled'])
      .default('pending')
      .notNull(),
    mpesaReceiptNumber: varchar('mpesa_receipt_number', { length: 50 }),
    checkoutRequestId: varchar('checkout_request_id', { length: 100 }),
    merchantRequestId: varchar('merchant_request_id', { length: 100 }),
    rawCallbackPayload: json('raw_callback_payload'),
    createdAt: datetime('created_at', { mode: 'string' })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: datetime('updated_at', { mode: 'string' })
      .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (t) => ({
    uqCheckoutRequest: uniqueIndex('uq_checkout_request').on(t.checkoutRequestId),
    fkPaymentsUser: foreignKey({
      columns: [t.userId],
      foreignColumns: [users.id],
      name: 'fk_payments_user',
    }).onDelete('set null'),
  })
);

// ── AUDIT LOG ─────────────────────────────────────────────────────────
export const auditLog = mysqlTable(
  'audit_log',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).primaryKey().autoincrement(),
    userId: bigint('user_id', { mode: 'number', unsigned: true }),
    action: varchar('action', { length: 100 }).notNull(),
    entity: varchar('entity', { length: 100 }).notNull(),
    entityId: bigint('entity_id', { mode: 'number', unsigned: true }),
    createdAt: datetime('created_at', { mode: 'string' })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (t) => ({
    fkAuditUser: foreignKey({
      columns: [t.userId],
      foreignColumns: [users.id],
      name: 'fk_audit_user',
    }).onDelete('set null'),
  })
);

// ── ANNOUNCEMENTS ─────────────────────────────────────────────────────
export const announcements = mysqlTable('announcements', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  title: varchar('title', { length: 150 }).notNull(),
  content: text('content').notNull(),
  sortOrder: int('sort_order').default(0).notNull(),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

// ── WORD OF THE DAY ───────────────────────────────────────────────────
export const wordOfTheDay = mysqlTable('word_of_the_day', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  content: text('content').notNull(),
  reference: varchar('reference', { length: 100 }).notNull(),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

// ── SABBATH GALLERY ───────────────────────────────────────────────────
export const sabbathGallery = mysqlTable('sabbath_gallery', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  title: varchar('title', { length: 150 }),
  imageUrl: varchar('image_url', { length: 1000 }).notNull(),
  linkUrl: varchar('link_url', { length: 500 }),
  icon: varchar('icon', { length: 50 }),
  dateTaken: date('date_taken', { mode: 'string' }),
  sortOrder: int('sort_order').default(0).notNull(),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

// ── HERO SLIDES & PAGE BANNERS ────────────────────────────────────────
export const heroSlides = mysqlTable('hero_slides', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  title: varchar('title', { length: 200 }).notNull(),
  subtitle: text('subtitle'),
  imageUrl: varchar('image_url', { length: 1000 }).notNull(),
  buttonText: varchar('button_text', { length: 100 }),
  buttonLink: varchar('button_link', { length: 500 }),
  page: varchar('page', { length: 100 }).default('home').notNull(),
  sortOrder: int('sort_order').default(0).notNull(),
  isActive: tinyint('is_active').default(1).notNull(),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

// ── TUMSDA DIGEST / MONTHLY PUBLICATIONS ──────────────────────────────
export const tumsdaDigest = mysqlTable('tumsda_digest', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  title: varchar('title', { length: 200 }).default('TUMSDA Digest').notNull(),
  edition: varchar('edition', { length: 150 }),
  description: text('description'),
  coverImageUrl: varchar('cover_image_url', { length: 1000 }),
  fileUrl: varchar('file_url', { length: 1000 }).notNull(),
  fileName: varchar('file_name', { length: 255 }),
  isActive: tinyint('is_active').default(1).notNull(),
  sortOrder: int('sort_order').default(0).notNull(),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

// ── MISSION FORM FIELDS (Dynamic Form Builder) ────────────────────────
export const missionFormFields = mysqlTable(
  'mission_form_fields',
  {
    id: int('id', { unsigned: true }).primaryKey().autoincrement(),
    fieldKey: varchar('field_key', { length: 100 }).notNull(),
    section: varchar('section', { length: 120 }).notNull(),
    label: varchar('label', { length: 255 }).notNull(),
    fieldType: mysqlEnum('field_type', [
      'text',
      'tel',
      'email',
      'number',
      'textarea',
      'select',
      'radio',
      'checkbox',
    ]).notNull(),
    placeholder: varchar('placeholder', { length: 255 }),
    helperText: varchar('helper_text', { length: 500 }),
    options: json('options').$type<string[]>(),
    required: tinyint('required').default(0).notNull(),
    enabled: tinyint('enabled').default(1).notNull(),
    conditionalOnKey: varchar('conditional_on_key', { length: 100 }),
    conditionalOnValue: varchar('conditional_on_value', { length: 100 }),
    sortOrder: int('sort_order').default(0).notNull(),
    createdAt: datetime('created_at', { mode: 'string' })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: datetime('updated_at', { mode: 'string' })
      .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (t) => ({
    uqMissionFieldKey: uniqueIndex('uq_mission_field_key').on(t.fieldKey),
  })
);

// ── MISSION REGISTRATIONS ─────────────────────────────────────────────
export const missionRegistrations = mysqlTable('mission_registrations', {
  id: bigint('id', { mode: 'number', unsigned: true }).primaryKey().autoincrement(),
  missionId: int('mission_id', { unsigned: true }),
  missionTitle: varchar('mission_title', { length: 200 }),
  fullName: varchar('full_name', { length: 150 }).notNull(),
  phone: varchar('phone', { length: 30 }).notNull(),
  email: varchar('email', { length: 150 }),
  gender: varchar('gender', { length: 30 }),
  yearOfStudy: varchar('year_of_study', { length: 60 }),
  tshirtSize: varchar('tshirt_size', { length: 20 }),
  responses: json('responses').$type<Record<string, unknown>>().notNull(),
  pledgeAmount: varchar('pledge_amount', { length: 100 }),
  paymentStatus: mysqlEnum('payment_status', ['none', 'pending', 'completed', 'failed'])
    .default('none')
    .notNull(),
  paymentAmount: decimal('payment_amount', { precision: 10, scale: 2 }),
  mpesaCheckoutRequestId: varchar('mpesa_checkout_request_id', { length: 100 }),
  mpesaReceiptNumber: varchar('mpesa_receipt_number', { length: 50 }),
  groupingExcluded: tinyint('grouping_excluded').default(0).notNull(),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

// ── MISSION DOOR-TO-DOOR GROUPS ───────────────────────────────────────
export const missionGroups = mysqlTable('mission_groups', {
  id: int('id', { unsigned: true }).primaryKey().autoincrement(),
  missionId: int('mission_id', { unsigned: true }),
  groupNumber: int('group_number').notNull(),
  name: varchar('name', { length: 120 }).notNull(),
  isLocked: tinyint('is_locked').default(0).notNull(),
  createdAt: datetime('created_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: datetime('updated_at', { mode: 'string' })
    .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
    .notNull(),
});

export const missionGroupMembers = mysqlTable(
  'mission_group_members',
  {
    id: bigint('id', { mode: 'number', unsigned: true }).primaryKey().autoincrement(),
    groupId: int('group_id', { unsigned: true }).notNull(),
    registrationId: bigint('registration_id', { mode: 'number', unsigned: true }),
    memberName: varchar('member_name', { length: 150 }).notNull(),
    memberPhone: varchar('member_phone', { length: 30 }).notNull(),
    gender: varchar('gender', { length: 30 }),
    yearOfStudy: varchar('year_of_study', { length: 60 }),
    comfortLevel: varchar('comfort_level', { length: 80 }),
    experienceScore: int('experience_score').default(0).notNull(),
    experienceTier: mysqlEnum('experience_tier', ['leader', 'intermediate', 'new'])
      .default('new')
      .notNull(),
    roleInGroup: mysqlEnum('role_in_group', ['leader', 'member']).default('member').notNull(),
    isManual: tinyint('is_manual').default(0).notNull(),
    createdAt: datetime('created_at', { mode: 'string' })
      .default(sql`CURRENT_TIMESTAMP`)
      .notNull(),
    updatedAt: datetime('updated_at', { mode: 'string' })
      .default(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`)
      .notNull(),
  },
  (t) => ({
    fkGroup: foreignKey({
      columns: [t.groupId],
      foreignColumns: [missionGroups.id],
      name: 'fk_mgm_group',
    }).onDelete('cascade'),
    fkReg: foreignKey({
      columns: [t.registrationId],
      foreignColumns: [missionRegistrations.id],
      name: 'fk_mgm_registration',
    }).onDelete('cascade'),
  })
);


