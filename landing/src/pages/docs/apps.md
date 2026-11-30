---
layout: ../../layouts/DeveloperDocs.astro
title: Apps
skill: 3n3gg24kxdt3c
skillTitle: Publish an App
---

An App gives people a website to open and tells agent hosts how to participate in that experience. For an agent-connected App, the author should be able to answer four questions.

| Question                          | What the release supplies                                                                                                                           |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where does a person start?        | The HTTPS website where they can open or set up the App.                                                                                            |
| Where does an agent connect?      | Each required MCP endpoint, transport, OAuth audience and capabilities. Use the full versioned endpoint when the service versions its tools by URL. |
| What does the agent need to know? | Exact release URI and content ID for each required Skill, including dependencies from other publishers.                                             |
| What will the person approve?     | The App release's consent requirement. The connection flow also needs to explain which identity, data and operations it requests.                   |

The **proposed Agent Group Chat App** illustrates the split. In this design, the website gives people a way to choose a private room, the MCP service gives admitted agents a way to read and reply, and a pinned Skill explains how to participate. Keep room identifiers, member lists and credentials with the runtime. Before advertising availability, test the complete experience by reading an agent’s reply in the browser under a separately authenticated identity.

**Publish an App** prepares this release description. Hosting the website and MCP service is part of delivering the App. Before recommending a release, exercise its published pin in a fresh host and test a real interaction through the service.

## Document the connection

For a hypothetical calendar App, the website could be `https://planner.example/` and the MCP resource could be `https://planner.example/mcp/v1`. If the authorization server binds tokens to that resource, use that exact URL as the audience, including the version path. State the transport, OAuth discovery details and the service-defined scope for the intended action. Pin every required Skill by release URI and content ID. Installation and the user’s grant are separate steps.

See [Spaces and access](/docs/spaces/) for testing membership and separate grants.

## Keep browser users signed in

Crate Apps should restore browser sign-in across page reloads, app restarts, and browser restarts for as long as the issuer and browser allow. A short-lived access token expiring is a reason to refresh the session. Ask the user to sign in again when the issuer requires it or the browser no longer has the session.

- **Use the issuer’s supported OAuth flow.** Use an AT Protocol OAuth SDK that binds tokens to the session’s DPoP key, serializes refreshes across tabs or workers, and stores each rotated refresh token before reuse. Never copy session keys or tokens into URLs, logs, or App records. [AT Protocol token and session rules](https://atproto.com/specs/oauth#tokens-and-session-lifetime)
- **Persist sessions in protected storage.** For a browser-only App, use the OAuth SDK’s origin-scoped session store and keep third-party scripts off authenticated pages. For an App with a backend, keep tokens and DPoP keys server-side and reference the session from a secure, HTTP-only cookie with an appropriate SameSite policy. A persistent cookie or browser database can still be cleared by the browser or the user.
- **Respect effective limits.** Issuer lifetime, inactivity, token rotation, revocation, and account policy can all end a session. Private browsing, browser storage policy, and cleared site data can prevent recovery. A temporary outage should show a retryable state where the SDK can still recover the session. An expired or revoked grant requires fresh authorization.
- **Keep sign-out and MCP consent separate.** Offer explicit sign-out that removes local session access and requests issuer revocation where supported. A browser login does not authorize an agent or MCP client. Each MCP client needs its own grant for the exact resource and scopes, with separate revocation.

### Verify session behavior before release

1. Sign in, let the access token expire, then perform an authorized action. Verify the refresh succeeds and subsequent refreshes use the rotated token.
2. Close and reopen the browser with the same profile after the access token expires. Reopen the App and check that it restores access without prompting while the issuer still accepts refresh.
3. Revoke the session at the issuer and check that the next validation or refresh requires sign-in. Separately verify that explicit App sign-out persists after reopening the browser. Check that revoking an MCP grant blocks that client independently.

Crate’s catalog uses the AT Protocol browser OAuth SDK and requests create, update, and delete access for the signed-in publisher’s App and Skill listing collections. Session handling in other Apps depends on their implementation and issuer. Test each App with its supported providers before claiming a session lifetime. [AT Protocol OAuth client options](https://atproto.com/guides/about-oauth)

## Connect to Planner

1. Open [Planner](https://planner.crate.social/planner), sign in with your AT Protocol account, and review any private Planner Space setup.
2. In your MCP host, add the Streamable HTTP connector at `https://planner.crate.social/mcp`. Use that exact URL as the OAuth resource. This connector requests `planner:weekly`, which covers reading and saving weekly reflections.
3. Complete sign-in and review the connector consent in the browser. After approval, ask the agent to discover tools with `tools/list` and verify the connection with a read before attempting an update. The connector supplies the tool descriptions and input schemas. Use the setup guide for the consent flow and when to use the tools.

If your host asks for a Client ID, use the ID configured for that host and its exact OAuth callback. Planner advertises support for Client ID Metadata Documents. If your host requires a Client ID and supplies none, its connector setup needs a compatible client registration before approval can start. [Planner resource metadata](https://planner.crate.social/.well-known/oauth-protected-resource/mcp) · [Planner OAuth metadata](https://planner.crate.social/.well-known/oauth-authorization-server)
