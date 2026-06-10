import { pgTable, serial, integer, text, timestamp, varchar, index } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"


export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

export const users = pgTable(
	"users",
	{
		id: serial("id").primaryKey(),
		username: varchar("username", { length: 50 }).notNull().unique(),
		password: varchar("password", { length: 255 }).notNull(),
		created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [
		index("users_username_idx").on(table.username),
	]
);

export const gameRecords = pgTable(
	"game_records",
	{
		id: serial("id").primaryKey(),
		userId: integer("user_id").notNull(),
		characterId: varchar("character_id", { length: 50 }).notNull(),
		intimacyLevel: integer("intimacy_level").notNull(),
		milestoneName: varchar("milestone_name", { length: 50 }).notNull(),
		totalRounds: integer("total_rounds").notNull(),
		achievedAt: timestamp("achieved_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [
		index("game_records_user_idx").on(table.userId),
		index("game_records_user_char_idx").on(table.userId, table.characterId),
	]
);
