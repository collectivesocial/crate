import type { Kysely } from 'kysely';
import type { Database } from '../src/lib/db';

export async function up(db: Kysely<Database>): Promise<void> {
  await db.schema
    .createTable('agent_identity_setup')
    .addColumn('owner_did', 'text', (col) => col.notNull())
    .addColumn('agent_did', 'text', (col) => col.notNull())
    .addColumn('saved_at', 'timestamptz', (col) => col.notNull())
    .addPrimaryKeyConstraint('agent_identity_setup_pair', [
      'owner_did',
      'agent_did',
    ])
    .execute();
}

export async function down(db: Kysely<Database>): Promise<void> {
  await db.schema.dropTable('agent_identity_setup').execute();
}
