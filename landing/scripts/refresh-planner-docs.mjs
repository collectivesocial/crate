import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const planner = 'https://planner.crate.social';
const resource = planner + '/mcp';
const scopes = ['planner:rhythms'];
const repo = 'brittanyellich/crate-planner';
const api = 'https://api.github.com/repos/' + repo;
const runs =
  api +
  '/actions/workflows/deploy-planner.yml/runs?branch=main&event=push&status=success&per_page=1';
const docs = new URL('../src/pages/docs/apps.md', import.meta.url);
const heading = '## Connect to Planner\n';
const validSha = (sha) => typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha);

async function request(fetcher, url, status = 200, headers) {
  const response = await fetcher(url, {
    redirect: 'error',
    cache: 'no-store',
    headers,
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status !== status) {
    const limit = response.headers.get('x-ratelimit-remaining');
    const hint = limit === '0' ? ' (GitHub rate limit exhausted)' : '';
    throw new Error(`Unexpected HTTP ${response.status} from ${url}${hint}`);
  }
  return response;
}

export async function deployedPlanner(fetcher, githubToken) {
  // Both callers of this helper construct fixed GitHub API URLs below.
  const githubRequest = async (url) => {
    if (githubToken) {
      try {
        return await request(fetcher, url, 200, {
          Authorization: `Bearer ${githubToken}`,
        });
      } catch (error) {
        if (!/^Unexpected HTTP (401|403|404) /.test(error.message)) throw error;
        // Public Actions metadata can be readable even when an installation
        // token is restricted to its own repository.
      }
    }
    return request(fetcher, url);
  };
  const { workflow_runs } = await (await githubRequest(runs)).json();
  const run = workflow_runs?.[0];
  if (
    !run ||
    run.head_repository?.full_name !== repo ||
    run.head_branch !== 'main' ||
    run.event !== 'push' ||
    run.conclusion !== 'success' ||
    !Number.isSafeInteger(run.id) ||
    !Number.isSafeInteger(run.run_attempt) ||
    !validSha(run.head_sha)
  ) {
    throw new Error('Expected a successful Planner main push deployment');
  }
  const jobsUrl = `${api}/actions/runs/${run.id}/attempts/${run.run_attempt}/jobs?per_page=100`;
  const { jobs } = await (await githubRequest(jobsUrl)).json();
  if (
    !jobs?.some((job) => job.name === 'deploy' && job.conclusion === 'success')
  ) {
    throw new Error(
      'Expected the Planner deploy job to succeed in this run attempt'
    );
  }
  const health = await request(fetcher, planner + '/healthz', 204);
  if (health.headers.get('X-Planner-Revision') !== run.head_sha) {
    throw new Error(
      'Planner health revision does not match the successful deployment SHA'
    );
  }
  const metadata = await (
    await request(
      fetcher,
      planner + '/.well-known/oauth-protected-resource/mcp'
    )
  ).json();
  if (
    metadata.resource !== resource ||
    JSON.stringify(metadata.authorization_servers) !==
      JSON.stringify([planner]) ||
    JSON.stringify(metadata.scopes_supported) !== JSON.stringify(scopes)
  ) {
    throw new Error(
      'Planner OAuth metadata changed. Review the Crate connection instructions before refreshing.'
    );
  }
  return run.head_sha;
}

export function markPlannerSection(markdown, sha) {
  if (!validSha(sha) || markdown.split(heading).length !== 2) {
    throw new Error('Expected one Planner section and an exact deployment SHA');
  }
  return markdown.replace(
    heading,
    heading +
      `\n<p data-planner-deploy="${sha}">Planner deployment verified for this guide.</p>\n`
  );
}

export function verifyPublished(html, sha) {
  if (
    !validSha(sha) ||
    !html.includes(`data-planner-deploy="${sha}"`) ||
    !html.includes(resource) ||
    !html.includes(scopes[0])
  ) {
    throw new Error(
      'Live Apps docs do not yet match the expected Planner refresh'
    );
  }
}

async function main() {
  if (process.argv[2] === 'verify') {
    const sha = process.argv[3];
    if (!validSha(sha))
      throw new Error('Missing expected Planner deployment SHA');
    for (let attempt = 1; ; attempt++) {
      try {
        const url = 'https://crate.social/docs/apps/?planner_revision=' + sha;
        verifyPublished(await (await request(fetch, url)).text(), sha);
        return;
      } catch (error) {
        if (attempt === 6) throw error;
        await new Promise((resolve) => setTimeout(resolve, 5_000));
      }
    }
  }
  const sha = await deployedPlanner(
    fetch,
    process.env.PLANNER_ACTIONS_READ_TOKEN
  );
  await writeFile(docs, markPlannerSection(await readFile(docs, 'utf8'), sha));
  await appendFile(process.env.GITHUB_OUTPUT, `sha=${sha}\n`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  await main();
