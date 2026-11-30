import {
  resolveIdentity,
  reviewIdentity,
  signupLink,
} from './identity-review.js';

const form = document.querySelector('#identity-review');
const mode = document.querySelector('#setup-mode');
const agent = document.querySelector('#agent-identity');
const owner = document.querySelector('#owner-identity');
const label = document.querySelector('#agent-label');
const status = document.querySelector('#identity-status');
const result = document.querySelector('#identity-result');
const summary = document.querySelector('#identity-summary');
const next = document.querySelector('#identity-next');
const signup = document.querySelector('#identity-signup');
const copy = document.querySelector('#copy-identity');
const submit = form.querySelector('button');
const query = new URLSearchParams(location.search);
agent.value = (query.get('agent') ?? '').slice(0, 253);
owner.value = (query.get('owner') ?? '').slice(0, 253);
if (query.get('mode') === 'new') mode.value = 'new';

const saved = document.querySelector('#saved-setups');
const savedStatus = document.querySelector('#saved-status');
const savedList = document.querySelector('#saved-setup-list');
const signIn = document.querySelector('#identity-sign-in');
const save = document.querySelector('#save-identity');
const configuredApi = document.querySelector('[data-identity-api]')?.dataset
  .identityApi;
const api = configuredApi ? new URL(configuredApi) : null;
const draftKey = 'crate.identity.setup.sign-in';
let savedOwner;
let reviewedPair;

try {
  const draft = JSON.parse(sessionStorage.getItem(draftKey));
  sessionStorage.removeItem(draftKey);
  if (draft && !query.has('agent') && !query.has('owner')) {
    agent.value = draft.agent;
    owner.value = draft.owner;
    mode.value = draft.mode;
  }
} catch {
  /* The form remains available without browser storage. */
}

async function loadSaved() {
  if (!api) return;
  saved.hidden = false;
  try {
    const response = await fetch(new URL('/api/agent-identity-setups', api), {
      credentials: 'include',
      cache: 'no-store',
    });
    if (response.status === 401) {
      savedOwner = null;
      savedList.replaceChildren();
      signIn.hidden = false;
      savedStatus.textContent =
        'Enter your owner handle above, then sign in to save or reopen a setup.';
      return;
    }
    if (!response.ok) throw new Error('Could not load');
    const { ownerDid, setups } = await response.json();
    savedOwner = ownerDid;
    save.hidden = reviewedPair?.ownerDid !== savedOwner;
    signIn.hidden = true;
    savedStatus.textContent = setups.length
      ? 'Open a setup to check its current binding.'
      : 'No setups saved for this account yet.';
    savedList.replaceChildren(
      ...setups.map((setup) => {
        const row = document.createElement('li');
        const link = document.createElement('a');
        const url = new URL('/identity/setup/', location.origin);
        url.search = new URLSearchParams({
          agent: setup.agent_did,
          owner: ownerDid,
        });
        link.href = url.href;
        link.textContent = setup.agent_did;
        row.append(link);
        return row;
      })
    );
  } catch {
    savedStatus.textContent =
      'Saved setups are unavailable. You can still review public identity records.';
  }
}
void loadSaved();

signIn.addEventListener('click', async () => {
  if (!api || !owner.value.trim()) {
    owner.focus();
    return;
  }
  signIn.disabled = true;
  try {
    const account = await resolveIdentity(owner.value);
    try {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({
          agent: agent.value,
          owner: account.did,
          mode: mode.value,
        })
      );
    } catch {
      /* Sign-in also works when the draft cannot be remembered. */
    }
    const login = new URL('/oauth/login', api);
    login.search = new URLSearchParams({
      handle: account.did,
      destination: 'identity-setup',
    });
    location.assign(login.href);
  } catch {
    savedStatus.textContent = 'Could not resolve the owner for sign-in.';
    signIn.disabled = false;
  }
});

save.addEventListener('click', async () => {
  const pair = reviewedPair;
  if (!api || !pair || savedOwner !== pair.ownerDid) return;
  save.disabled = true;
  try {
    const response = await fetch(new URL('/api/agent-identity-setups', api), {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pair),
    });
    if (!response.ok) throw new Error('Could not save');
    status.textContent = 'Setup saved. It will be checked again when reopened.';
    await loadSaved();
  } catch {
    status.textContent =
      'Setup could not be saved. Check your sign-in and try again.';
  } finally {
    save.disabled = false;
  }
});

function reset() {
  result.hidden = true;
  signup.hidden = true;
  signup.removeAttribute('href');
  copy.hidden = true;
  save.hidden = true;
  reviewedPair = undefined;
  label.textContent =
    mode.value === 'new'
      ? 'Agent handle prefix on .crate.social'
      : 'Agent handle or DID';
}
reset();
form.addEventListener('input', reset);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  reset();
  submit.disabled = true;
  status.textContent = 'Checking public identity records…';
  const proposed = [mode.value, agent.value, owner.value];
  const current = () =>
    proposed.every(
      (value, index) => [mode.value, agent.value, owner.value][index] === value
    );
  try {
    if (proposed[0] === 'new') {
      const account = await resolveIdentity(proposed[2]);
      if (!current()) return;
      const link = signupLink(proposed[1].trim().toLowerCase(), account);
      summary.textContent = `Owner: ${account.handle ?? account.did}\nOwner DID: ${account.did}`;
      next.textContent = link
        ? 'On the PDS, sign in as this owner and approve signup. The PDS checks the invite, handle and quota.'
        : account.pds === 'https://pds.crate.social'
          ? 'Enter a valid .crate.social prefix.'
          : 'This signup handoff currently requires a Crate PDS owner account.';
      if (link) {
        signup.href = link;
        signup.hidden = false;
      }
    } else {
      const review = await reviewIdentity(proposed[1], proposed[2]);
      if (!current()) return;
      summary.textContent = [
        `Agent: ${review.agent.handle ?? review.agent.did}`,
        `Agent DID: ${review.agent.did}`,
        `PDS: ${review.agent.pds ?? 'Unavailable'}`,
        `Owner: ${review.owner.handle ?? review.owner.did}`,
        `Owner DID: ${review.owner.did}`,
        `Agent declaration: ${review.declaration}`,
        `Owner endorsement: ${review.endorsement}`,
        ...(review.declaration === 'conflicting' && review.currentPrincipal
          ? [`Current principal: ${review.currentPrincipal}`]
          : []),
      ].join('\n');
      const complete =
        review.declaration === 'verified' && review.endorsement === 'verified';
      copy.hidden = !complete;
      reviewedPair = { agentDid: review.agent.did, ownerDid: review.owner.did };
      save.hidden = savedOwner !== reviewedPair.ownerDid;
      next.textContent = complete
        ? 'Owner binding verified. App access is a separate approval.'
        : review.declaration === 'conflicting'
          ? 'Review the existing principal before making an identity change.'
          : 'This page checks public evidence. Use the Identity Skill on your machine if you need to complete linking.';
    }
    result.hidden = false;
  } catch {
    if (current())
      status.textContent =
        'The public identity check could not be completed. Check the pair and try again.';
    return;
  } finally {
    submit.disabled = false;
  }
  status.textContent = '';
});

copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(summary.textContent);
    status.textContent = 'Verified identity copied.';
  } catch {
    status.textContent = 'Copy the verified identity details shown below.';
  }
});
