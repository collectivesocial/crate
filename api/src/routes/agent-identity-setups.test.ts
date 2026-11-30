import { once } from 'node:events';
import express from 'express';
import { expect, test, vi } from 'vitest';
import type { AppContext } from '../context';
import { createAgentIdentitySetupsRouter } from './agent-identity-setups';

vi.mock('../config', () => ({
  config: { CORS_ORIGIN: 'https://crate.example' },
}));
vi.mock('../oauth/session', () => ({
  getSessionAgent: async (req: express.Request) => ({
    did: req.get('test-did'),
  }),
}));

test('saves only under the authenticated owner and lists only their setup DIDs', async () => {
  const ownerDid = 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa';
  const agentDid = 'did:plc:bbbbbbbbbbbbbbbbbbbbbbbb';
  const otherDid = 'did:plc:cccccccccccccccccccccccc';
  const rows: Array<{ owner_did: string; agent_did: string; saved_at: Date }> =
    [];
  const db = {
    insertInto: () => ({
      values: (row: (typeof rows)[number]) => ({
        onConflict: () => ({
          execute: async () => {
            const index = rows.findIndex(
              (existing) =>
                existing.owner_did === row.owner_did &&
                existing.agent_did === row.agent_did
            );
            if (index < 0) rows.push(row);
            else rows[index] = row;
          },
        }),
      }),
    }),
    selectFrom: () => ({
      select: () => ({
        where: (_field: string, _operator: string, did: string) => {
          const chain = {
            orderBy: () => chain,
            limit: () => chain,
            execute: async () =>
              rows
                .filter((row) => row.owner_did === did)
                .map((row) => ({
                  agent_did: row.agent_did,
                  saved_at: row.saved_at,
                })),
          };
          return chain;
        },
      }),
    }),
  };
  const app = express();
  app.use(express.json());
  app.use(createAgentIdentitySetupsRouter({ db } as unknown as AppContext));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('Missing test port');
    const url = `http://127.0.0.1:${address.port}/agent-identity-setups`;
    const put = (did = '', origin = 'https://crate.example', extra = {}) =>
      fetch(url, {
        method: 'PUT',
        headers: {
          origin,
          'test-did': did,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ agentDid, ownerDid, ...extra }),
      });
    expect((await fetch(url)).status).toBe(401);
    expect((await put()).status).toBe(401);
    expect((await put(otherDid)).status).toBe(403);
    expect((await put(ownerDid, 'https://other.example')).status).toBe(403);
    expect((await put(ownerDid, undefined, { proof: 'verified' })).status).toBe(
      400
    );
    expect((await put(ownerDid)).status).toBe(204);
    expect((await put(ownerDid)).status).toBe(204);
    expect(rows).toHaveLength(1);
    const own = await fetch(url, { headers: { 'test-did': ownerDid } });
    expect(own.headers.get('cache-control')).toBe('private, no-store');
    expect(await own.json()).toMatchObject({
      ownerDid,
      setups: [{ agent_did: agentDid }],
    });
    const other = await fetch(url, { headers: { 'test-did': otherDid } });
    expect(await other.json()).toEqual({ ownerDid: otherDid, setups: [] });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
