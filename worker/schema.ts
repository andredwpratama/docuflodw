import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

/* Better Auth's four tables, with its own field names. */
export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  image: text('image'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
})

export const session = sqliteTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (t) => [index('session_user').on(t.userId)],
)

export const account = sqliteTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: integer('access_token_expires_at', { mode: 'timestamp_ms' }),
    refreshTokenExpiresAt: integer('refresh_token_expires_at', { mode: 'timestamp_ms' }),
    scope: text('scope'),
    password: text('password'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('account_user').on(t.userId)],
)

export const verification = sqliteTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('verification_identifier').on(t.identifier)],
)

/* DocuFlow's tables. JSON columns stay plain text, so the Worker decides when to parse them. */
export const documents = sqliteTable(
  'documents',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    source: text('source', { enum: ['paste', 'pdf'] }).notNull(),
    pages: integer('pages'),
    paragraphs: integer('paragraphs').notNull(),
    characters: integer('characters').notNull(),
    opening: text('opening').notNull(),
    text: text('text').notNull(),
    marks: text('marks').notNull(),
    textVersion: integer('text_version').notNull().default(1),
    openedAt: integer('opened_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    deletedAt: integer('deleted_at', { mode: 'timestamp_ms' }),
  },
  (t) => [
    index('documents_user_opened').on(t.userId, t.deletedAt, t.openedAt),
    index('documents_deleted').on(t.deletedAt),
  ],
)

export const questions = sqliteTable(
  'questions',
  {
    id: text('id').primaryKey(),
    documentId: text('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    question: text('question').notNull(),
    mode: text('mode', { enum: ['fast', 'deep'] }).notNull(),
    status: text('status', { enum: ['done', 'missing', 'failed'] }).notNull(),
    short: text('short').notNull(),
    citations: text('citations').notNull(),
    near: text('near').notNull(),
    paragraphsRead: text('paragraphs_read').notNull(),
    textVersion: integer('text_version').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    clearedAt: integer('cleared_at', { mode: 'timestamp_ms' }),
  },
  (t) => [
    index('questions_document').on(t.documentId, t.clearedAt, t.createdAt),
    index('questions_cleared').on(t.clearedAt),
  ],
)

export const extractions = sqliteTable(
  'extractions',
  {
    id: text('id').primaryKey(),
    documentId: text('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    mode: text('mode', { enum: ['item', 'document'] }).notNull(),
    itemName: text('item_name').notNull(),
    fields: text('fields').notNull(),
    rows: text('rows'),
    /** Length of `rows`, so the library never parses them. */
    rowCount: integer('row_count').notNull().default(0),
    ranWith: text('ran_with'),
    paragraphsRead: integer('paragraphs_read'),
    textVersion: integer('text_version').notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [uniqueIndex('extractions_document_mode').on(t.documentId, t.mode)],
)

/** One row for each person and UTC day. `user_id` `*` holds the neurons of the whole app. */
export const aiUsage = sqliteTable(
  'ai_usage',
  {
    userId: text('user_id').notNull(),
    day: text('day').notNull(),
    answers: integer('answers').notNull().default(0),
    neurons: real('neurons').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
)
