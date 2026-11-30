import { once } from 'node:events';
import express from 'express';
import { expect, test, vi } from 'vitest';
import type { AppContext } from '../context';
import { createCatalogModerationRouter } from './catalog-moderation';

vi.mock('../config', () => ({
  config: {
    CATALOG_ADMIN_DIDS: 'did:plc:abcdefghijklmnopqrstuvwx',
    CORS_ORIGIN: 'https://crate.example',
  },
}));
vi.mock('../oauth/session', () => ({
  getSessionAgent: async (req: express.Request) => ({
    did: req.get('test-did'),
  }),
}));

test('only an authenticated admin can remove and restore; public reads omit reasons', async () => {
  const did = 'did:plc:abcdefghijklmnopqrstuvwx';
  const uri = `at://${did}/social.crate.catalog.skill/3n3gqx2qampmi`;
  let saved: object | undefined;
  const db = {
    selectFrom: () => ({
      select: () => ({
        orderBy: () => ({ execute: async () => (saved ? [{ uri }] : []) }),
      }),
      selectAll: () => ({
        orderBy: () => ({ execute: async () => (saved ? [saved] : []) }),
      }),
    }),
    insertInto: () => ({
      values: (row: object) => ({
        onConflict: () => ({
          execute: async () => {
            saved = row;
          },
        }),
      }),
    }),
    deleteFrom: () => ({
      where: () => ({
        execute: async () => {
          saved = undefined;
        },
      }),
    }),
  };
  const app = express();
  app.use(express.json());
  app.use(
    '/api',
    createCatalogModerationRouter({ db } as unknown as AppContext)
  );
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const base = `http://127.0.0.1:${address.port}/api/catalog/`;
    const moderation = base + 'moderation';
    const headers = {
      'content-type': 'application/json',
      origin: 'https://crate.example',
      'test-did': did,
    };
    const body = JSON.stringify({ uri, reason: ' Misleading listing ' });
    expect((await fetch(moderation)).status).toBe(401);
    const access = moderation + '/access';
    expect((await fetch(access)).status).toBe(401);
    expect(
      (
        await fetch(access, {
          headers: { 'test-did': 'did:web:other.example' },
        })
      ).status
    ).toBe(403);
    const approved = await fetch(access, { headers });
    expect(approved.status).toBe(204);
    expect(approved.headers.get('cache-control')).toBe('private, no-store');

    expect(
      (
        await fetch(moderation, {
          method: 'PUT',
          headers: { ...headers, 'test-did': 'did:web:other.example' },
          body,
        })
      ).status
    ).toBe(403);
    expect(
      (
        await fetch(moderation, {
          method: 'PUT',
          headers: { ...headers, origin: 'https://other.example' },
          body,
        })
      ).status
    ).toBe(403);
    expect(
      (
        await fetch(moderation, {
          method: 'PUT',
          headers,
          body: JSON.stringify({ uri, reason: ' ' }),
        })
      ).status
    ).toBe(400);
    expect(
      (await fetch(moderation, { method: 'PUT', headers, body })).status
    ).toBe(204);
    const admin = await fetch(moderation, { headers });
    expect(admin.headers.get('cache-control')).toBe('private, no-store');
    expect(await admin.json()).toMatchObject({
      removed: [{ uri, reason: 'Misleading listing', removed_by: did }],
    });
    expect(await (await fetch(base + 'removals')).json()).toEqual({
      removed: [uri],
    });
    expect(
      (
        await fetch(moderation, {
          method: 'DELETE',
          headers,
          body: JSON.stringify({ uri }),
        })
      ).status
    ).toBe(204);
    expect(await (await fetch(base + 'removals')).json()).toEqual({
      removed: [],
    });
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});
