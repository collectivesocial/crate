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
