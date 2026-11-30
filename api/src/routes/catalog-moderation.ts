import express from 'express';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { config } from '../config';
import type { AppContext } from '../context';
import { handler } from '../lib/http';
import { getSessionAgent } from '../oauth/session';

const listingUri = z
  .string()
  .max(512)
  .regex(
    /^at:\/\/did:(?:plc:[a-z2-7]{24}|web:[a-zA-Z0-9._:%-]+)\/social\.crate\.catalog\.(?:app|skill)\/[2-7a-z]{13}$/
  );
const removal = z
  .object({ uri: listingUri, reason: z.string().trim().min(1).max(500) })
  .strict();
const restoration = z.object({ uri: listingUri }).strict();

export function createCatalogModerationRouter(ctx: AppContext) {
  const router = express.Router();
  const admins = new Set(
    config.CATALOG_ADMIN_DIDS.split(',')
      .map((did) => did.trim())
      .filter(Boolean)
  );
  const path = '/catalog/moderation';

  async function requireAdmin(req: Request, res: Response) {
    res.setHeader('Cache-Control', 'private, no-store');
    if (!admins.size) {
      res.status(404).json({ error: 'Catalog moderation unavailable' });
      return null;
    }
    if (
      req.method !== 'GET' &&
      (!config.CORS_ORIGIN ||
        req.get('origin') !== config.CORS_ORIGIN ||
        !req.is('application/json'))
    ) {
      res.status(403).json({ error: 'Invalid request origin or content type' });
      return null;
    }

    const agent = await getSessionAgent(req, res, ctx);
    if (!agent?.did) {
      res.status(401).json({ error: 'Sign in to the Crate API' });
      return null;
    }
    if (!admins.has(agent.did)) {
      res.status(403).json({ error: 'Catalog administrator required' });
      return null;
    }
    return agent.did;
  }

  router.get(
    '/catalog/removals',
    handler(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      if (!admins.size)
        return res
          .status(404)
          .json({ error: 'Catalog moderation unavailable' });
      const rows = await ctx.db
        .selectFrom('catalog_removal')
        .select('uri')
        .orderBy('uri')
        .execute();
      return res.json({ removed: rows.map(({ uri }) => uri) });
    })
  );

  router.get(
    path + '/access',
    handler(async (req, res) => {
      if (await requireAdmin(req, res)) res.status(204).end();
    })
  );

  router.get(
    path,
    handler(async (req, res) => {
      if (!(await requireAdmin(req, res))) return;
      const removed = await ctx.db
        .selectFrom('catalog_removal')
        .selectAll()
        .orderBy('removed_at', 'desc')
        .execute();
      return res.json({ removed });
    })
  );

  router.put(
    path,
    handler(async (req, res) => {
      const did = await requireAdmin(req, res);
      if (!did) return;
      const parsed = removal.safeParse(req.body);
      if (!parsed.success)
        return res.status(400).json({
          error: 'Enter a listing AT URI and a reason of up to 500 characters.',
        });
      const values = {
        ...parsed.data,
        removed_by: did,
        removed_at: new Date(),
      };
      await ctx.db
        .insertInto('catalog_removal')
        .values(values)
        .onConflict((conflict) => conflict.column('uri').doUpdateSet(values))
        .execute();
      return res.status(204).end();
    })
  );

  router.delete(
    path,
    handler(async (req, res) => {
      if (!(await requireAdmin(req, res))) return;
      const parsed = restoration.safeParse(req.body);
      if (!parsed.success)
        return res.status(400).json({ error: 'Enter a listing AT URI.' });
      await ctx.db
        .deleteFrom('catalog_removal')
        .where('uri', '=', parsed.data.uri)
        .execute();
      return res.status(204).end();
    })
  );

  return router;
}
