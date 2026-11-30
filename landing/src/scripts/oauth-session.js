import {
  BrowserOAuthClient,
  buildLoopbackClientId,
} from '@atproto/oauth-client-browser';
import metadata from '../oauth-client-metadata.json';

export const catalogSignInScope = metadata.scope;

const callbackUrl = new URL('/account/', location.origin);
let clientPromise;
let sessionPromise;
let activeSession;
const listeners = new Set();

function setSession(session) {
  activeSession = session;
  for (const listener of listeners) listener(session);
}

export function getOAuthClient() {
  clientPromise ??= (async () => {
    const options = {
      responseMode: 'fragment',
      handleResolver: 'https://bsky.social',
      onSessionDeleted(sub) {
        if (sub === activeSession?.sub) {
          sessionPromise = Promise.resolve(null);
          setSession(null);
        }
      },
    };
    if (location.origin === new URL(metadata.client_id).origin) {
      return new BrowserOAuthClient({ ...options, clientMetadata: metadata });
    }
    const clientId = new URL(buildLoopbackClientId(callbackUrl));
    clientId.searchParams.set('scope', metadata.scope);
    return BrowserOAuthClient.load({ ...options, clientId: clientId.href });
  })();
  return clientPromise;
}

export function getSession() {
  sessionPromise ??= (async () => {
    const client = await getOAuthClient();
    const params =
      location.pathname === callbackUrl.pathname && client.readCallbackParams();
    const result = params
      ? await client.initCallback(params, callbackUrl.href)
      : await client.initRestore();
    setSession(result?.session ?? null);
    return activeSession;
  })();
  return sessionPromise;
}

export function onSessionChange(listener) {
  listeners.add(listener);
}

export async function signOutSession(session) {
  const client = await getOAuthClient();
  try {
    await client.revoke(session.sub);
  } finally {
    sessionPromise = Promise.resolve(null);
    setSession(null);
  }
}
