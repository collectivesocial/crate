import {
  BrowserOAuthClient,
  buildLoopbackClientId,
} from '@atproto/oauth-client-browser';
import { isValidHandle } from '@atproto/syntax';
import metadata from '../oauth-client-metadata.json';

const form = document.getElementById('sign-in');
const handle = document.getElementById('handle');
const submit = form.querySelector('button');
const status = document.getElementById('account-status');
const account = document.getElementById('signed-in');
const accountDid = document.getElementById('account-did');
const signOut = document.getElementById('sign-out');
let client;
let session;

function showSession(nextSession, message) {
  session = nextSession;
  accountDid.textContent = session?.sub ?? '';
  account.hidden = !session;
  form.hidden = Boolean(session);
  status.textContent = message;
}

async function initialize() {
  const callbackUrl = new URL('/account/', location.origin);
  try {
    const options = {
      responseMode: 'fragment',
      handleResolver: 'https://bsky.social',
      onSessionDeleted(sub) {
        if (sub === session?.sub) showSession(null, 'Signed out.');
      },
    };
    client =
      location.origin === new URL(metadata.client_id).origin
        ? new BrowserOAuthClient({ ...options, clientMetadata: metadata })
        : await BrowserOAuthClient.load({
            ...options,
            clientId: buildLoopbackClientId(callbackUrl),
          });
  } catch {
    status.textContent =
      'Sign-in is unavailable here. Use crate.social or a supported loopback preview.';
    return;
  }

  try {
    const params = client.readCallbackParams();
    const result = params
      ? await client.initCallback(params, callbackUrl.href)
      : await client.initRestore(true);
    showSession(
      result?.session,
      result?.session ? 'Signed in.' : 'Sign in with AT Protocol.'
    );
  } catch {
    showSession(null, 'Sign-in could not be completed. Please try again.');
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const identifier = handle.value.trim().replace(/^@/, '').toLowerCase();
  if (!isValidHandle(identifier)) {
    status.textContent =
      'Enter a valid AT Protocol handle, such as you.example.com.';
    handle.focus();
    return;
  }

  submit.disabled = true;
  status.textContent = 'Connecting to your account provider…';
  try {
    await client.signInRedirect(identifier, {
      scope: metadata.scope,
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    status.textContent =
      'Could not continue to your account provider. Please try again.';
    submit.disabled = false;
  }
});

signOut.addEventListener('click', async () => {
  if (!session) return;
  signOut.disabled = true;
  try {
    await client.revoke(session.sub);
    showSession(null, 'Signed out.');
  } catch {
    showSession(
      null,
      'Signed out of this browser. Your provider could not confirm revocation.'
    );
  } finally {
    signOut.disabled = false;
    handle.focus();
  }
});

void initialize();
