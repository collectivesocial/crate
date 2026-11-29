---
layout: ../../layouts/DeveloperDocs.astro
title: Skills
skill: 3n3gaq2dmdxlt
skillTitle: Publish a Skill
---

A Skill teaches an agent a repeatable task. Write its `SKILL.md` for an agent starting in a fresh workspace. Describe when to use it, what inputs to collect, the steps to follow, what success looks like and how to resume if a step fails. Put stable instructions and supporting files in the package. Collect account choices and consent when the Skill runs.

For example, **Publish a Skill** prepares a listing, package files and a pinned release. A useful acceptance test was installing its public release in a fresh profile and using it to author a _different_ Skill. Discovery alone would have missed a dependency on tools in the author's private checkout.

Bundle helpers, stylesheets and templates that the workflow needs, and reference them by package-relative paths. A local browser page can help someone review files or choose an account. Having that page can still make sense for a standalone Skill. If a workflow depends on another Skill, pin its exact release so the installer can verify and reuse it.

## Work through your first Skill

This example prepares a standalone **Weekly Review** Skill that needs only the notes someone gives it. It uses the published **Publish a Skill** release. The draft contains synthetic metadata and is for local review.

1. Open the [exact Publish a Skill release](https://crate.social/library#install/at%3A%2F%2Fdid%3Aplc%3Az3gqvrsh4rlww5h4yht7sxhf%2Fsocial.crate.catalog.release%2Fpublish-a-skill-v1/bafkreia4sytsahx26p5wcf7zmjvuotcfxvoczuobbqfcns645ga234t46e). Give the link to a host that supports Crate installs and have it verify the pin. Open `skills/publish-a-skill/SKILL.md` from that package and save its embedded Python block as `prepare-skill.py`.
2. Save the following as `SKILL.md`.

```markdown
---
name: weekly-review
description: Turn supplied weekly notes into a short review and next steps.
---

# Weekly Review

Ask for the notes and the week they cover. Group the notes into outcomes,
open questions, and next steps. Mark any missing context as a question.
Return a short Markdown review. If there are no notes, ask for them.
```

3. Save this example as `spec.json`. The DID is synthetic and is only for the local rehearsal.

```json
{
  "publisher": "did:plc:abcdefghijklmnopqrstuvwx",
  "slug": "weekly-review",
  "title": "Weekly Review",
  "summary": "Turn supplied weekly notes into a short review.",
  "releaseKey": "weekly-review-v1"
}
```

4. From the directory with those files, run the generator with Python 3. Choose a fresh output directory.

```sh
python3 prepare-skill.py SKILL.md spec.json weekly-review-draft
```

5. Review the generated listing, release, pin, and blob inventory. Test the Skill with sample notes in a fresh agent workspace. Before any real publication, use the actual publisher’s DID, regenerate and review the draft, then authorize the write through the publisher’s PDS. Verify public readback before sharing the pin. [Catalog records and release pins](/docs/catalog/)
