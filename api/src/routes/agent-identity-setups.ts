import express from 'express';
import { z } from 'zod';
import { config } from '../config';
import type { AppContext } from '../context';
import { handler } from '../lib/http';
import { getSessionAgent } from '../oauth/session';

const plc = z.string().regex(/^did:plc:[a-z2-7]{24}$/);
const pair = z.object({ agentDid: plc, ownerDid: plc }).strict();

export function createAgentIdentitySetupsRouter(ctx: AppContext) {
  const router = express.Router();
  router.get(
    '/agent-identity-setups',
    handler(async (req, res) => {
      res.setHeader('Cache-Control', 'private, no-store');
      const session = await getSessionAgent(req, res, ctx);
      if (!session?.did)
        return res.status(401).json({ error: 'Sign in first' });
      const setups = await ctx.db
        .selectFrom('agent_identity_setup')
        .select(['agent_did', 'saved_at'])
        .where('owner_did', '=', session.did)
        .orderBy('saved_at', 'desc')
        .orderBy('agent_did')
        .limit(50)
        .execute();
      return res.json({ ownerDid: session.did, setups });
    })
  );

  router.put(
    '/agent-identity-setups',
    handler(async (req, res) => {
      res.setHeader('Cache-Control', 'private, no-store');
      if (
        !config.CORS_ORIGIN ||
        req.get('origin') !== config.CORS_ORIGIN ||
        !req.is('application/json')
      ) {
        return res.status(403).json({ error: 'Request origin not allowed' });
      }
      const session = await getSessionAgent(req, res, ctx);
      if (!session?.did)
        return res.status(401).json({ error: 'Sign in first' });
      const parsed = pair.safeParse(req.body);
      if (!parsed.success || parsed.data.agentDid === parsed.data.ownerDid)
        return res
          .status(400)
          .json({ error: 'Expected distinct PLC identities' });
      const { agentDid, ownerDid } = parsed.data;
      if (ownerDid !== session.did)
        return res.status(403).json({ error: 'Sign in as the proposed owner' });
      const savedAt = new Date();
      await ctx.db
        .insertInto('agent_identity_setup')
        .values({
          agent_did: agentDid,
          owner_did: session.did,
          saved_at: savedAt,
        })
        .onConflict((conflict) =>
          conflict
            .columns(['owner_did', 'agent_did'])
            .doUpdateSet({ saved_at: savedAt })
        )
        .execute();
      return res.status(204).end();
    })
  );
  return router;
}
