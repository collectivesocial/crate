import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import {
  deployedPlanner,
  markPlannerSection,
  verifyPublished,
} from './refresh-planner-docs.mjs';

const sha = 'c'.repeat(40);
const origin = 'https://planner.crate.social';
const markdown = await readFile(
  new URL('../src/pages/docs/apps.md', import.meta.url),
  'utf8'
);

function fixture({
  branch = 'main',
  job = 'success',
  health = 204,
  revision = sha,
  scope = 'planner:rhythms',
} = {}) {
  const responses = [
    Response.json({
      workflow_runs: [
        {
          head_repository: { full_name: 'brittanyellich/crate-planner' },
          head_branch: branch,
          conclusion: 'success',
          event: 'push',
          head_sha: sha,
          id: 42,
          run_attempt: 2,
        },
      ],
    }),
    Response.json({ jobs: [{ name: 'deploy', conclusion: job }] }),
    new Response(null, {
      status: health,
      headers: revision === null ? {} : { 'X-Planner-Revision': revision },
    }),
    Response.json({
      resource: origin + '/mcp',
      authorization_servers: [origin],
      scopes_supported: [scope],
    }),
  ];
  return async (url) => {
    if (responses.length === 3)
      assert.match(url, /runs\/42\/attempts\/2\/jobs/);
    return responses.shift();
  };
}

test('successful deployment refreshes only the existing Planner section', async () => {
  assert.equal(await deployedPlanner(fixture()), sha);
  const updated = markPlannerSection(markdown, sha);
  assert.equal(
    updated.replace(/\n<p data-planner-deploy="[^"]+">[^<]+<\/p>\n/, ''),
    markdown
  );
  verifyPublished(updated, sha);
});

test('the refresh fails closed for an unverified deployment or changed metadata', async () => {
  await assert.rejects(
    deployedPlanner(fixture({ branch: 'topic' })),
    /main push/
  );
  await assert.rejects(
    deployedPlanner(fixture({ job: 'skipped' })),
    /deploy job/
  );
  await assert.rejects(deployedPlanner(fixture({ health: 503 })), /HTTP 503/);
  await assert.rejects(
    deployedPlanner(fixture({ scope: 'planner:weekly' })),
    /metadata changed/
  );
});

test('verification rejects stale Pages output and succeeds on retry without Planner redeploy', () => {
  assert.throws(
    () => verifyPublished(markPlannerSection(markdown, 'a'.repeat(40)), sha),
    /not yet match/
  );
  verifyPublished(markPlannerSection(markdown, sha), sha);
});

test('health must report the exact deployment SHA before a refresh can succeed', async () => {
  await assert.rejects(
    deployedPlanner(fixture({ revision: null })),
    /health revision/
  );
  await assert.rejects(
    deployedPlanner(fixture({ revision: 'b'.repeat(40) })),
    /health revision/
  );
  assert.equal(await deployedPlanner(fixture()), sha);
});
