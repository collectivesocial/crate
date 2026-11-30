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

function reset() {
  result.hidden = true;
  signup.hidden = true;
  signup.removeAttribute('href');
  copy.hidden = true;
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
