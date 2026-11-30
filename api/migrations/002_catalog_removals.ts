import type { Kysely } from 'kysely';
import type { Database } from '../src/lib/db';

export async function up(db: Kysely<Database>): Promise<void> {
  await db.schema
    .createTable('catalog_removal')
    .addColumn('uri', 'text', (col) => col.primaryKey())
    .addColumn('reason', 'text', (col) => col.notNull())
    .addColumn('removed_by', 'text', (col) => col.notNull())
    .addColumn('removed_at', 'timestamptz', (col) => col.notNull())
    .execute();
}

export async function down(db: Kysely<Database>): Promise<void> {
  await db.schema.dropTable('catalog_removal').execute();
}
