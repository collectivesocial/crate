import { isValidHandle } from '@atproto/syntax';
import {
  catalogSignInScope,
  getOAuthClient,
  getSession,
  onSessionChange,
  signOutSession,
} from './oauth-session.js';
import { showCatalogEditor } from './account-catalog-editor.js';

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
  const profile = document.getElementById('my-profile');
  profile.href = session
    ? '/profile/?did=' + encodeURIComponent(session.sub)
    : '/profile/';
  account.hidden = !session;
  form.hidden = Boolean(session);
  status.textContent = message;
  showCatalogEditor(nextSession, client);
}

async function initialize() {
  try {
    client = await getOAuthClient();
  } catch {
    status.textContent =
      'Sign-in is unavailable here. Use crate.social or a supported loopback preview.';
    return;
  }

  try {
    const restored = await getSession();
    showSession(
      restored,
      restored ? 'Signed in.' : 'Login with your Atmosphere account'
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
      scope: catalogSignInScope,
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
    await signOutSession(session);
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

onSessionChange((updated) => {
  if (!updated && session) showSession(null, 'Signed out.');
});

void initialize();
