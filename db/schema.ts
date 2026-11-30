import {sqliteTable,integer,text,uniqueIndex} from 'drizzle-orm/sqlite-core';
export const results=sqliteTable('results',{
 id:integer('id').primaryKey({autoIncrement:true}),round:integer('round').notNull(),branch:text('branch').notNull(),name:text('name').notNull(),score:integer('score').notNull(),created_at:text('created_at').notNull()
},t=>[uniqueIndex('results_round_branch_name_unique').on(t.round,t.branch,t.name)]);
