import { sql } from 'drizzle-orm'
import { index, int, mysqlTable, timestamp, uniqueIndex, varchar } from 'drizzle-orm/mysql-core'

export const users = mysqlTable('user', {
	id: int('id').primaryKey().autoincrement(),
	name: varchar('name', { length: 255 }).notNull(),
	email: varchar('email', { length: 255 }).notNull().unique(),
	password: varchar('password', { length: 255 }).notNull(),
	createdAt: timestamp('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
})

export const sessions = mysqlTable(
	'session',
	{
		id: int('id').primaryKey().autoincrement(),
		token: varchar('token', { length: 255 }).notNull(),
		userId: int('user_id').notNull().references(() => users.id),
		createdAt: timestamp('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
	},
	(table) => [
		uniqueIndex('session_token_unique').on(table.token),
		index('session_user_id_idx').on(table.userId),
	],
)
