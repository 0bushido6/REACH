---
type: schema
title: Wiki Schema (short version)
version: "1.14"
status: draft
created: 2026-11-25
updated: 2026-12-01
---

# Wiki Schema: short version (v1.14)

Read this every session. It is the short form of `00-meta/schema.md`, the full version, which wins wherever they differ. **Before a job in the table at the end, print its full rules and follow them.**

## What REACH is

Brian Doty's personal intelligence wiki: **Repository of Evidence, Analysis, Concepts and Human judgment**. Brian frames the task (think), the AI drafts (calculate), Brian approves, revises or rejects (verify). Nothing is part of the wiki until he has approved it.

## Never

- Never change `01-sources/` (one exception: renaming new files to `<Author Name> - <Name>` and fixing links).
- Never set `status: verified`, and never use the site's or plugin's Verify button. Only Brian does.
- Never add outside knowledge. Content comes only from sources in the vault (closed world). If a source is missing, say exactly what.
- Never delete a rejected draft: move it to `08-archive/` with `status: archived` and `rejected_reason`.
- Never include internship material, grades, instructor feedback or other students' work.
- Never commit or push without asking. Stage files by name.
- Never open or start REACH or Obsidian without asking Brian first, including hidden test runs of the site.
- Never put a video transcript in Git, or reproduce one on a page. Videos are cited by time (`at 12:34`).
- Never label an AI judgment as Brian's.
- Never put a confidence level and a likelihood term in one sentence of the wiki's own writing.

## Folders

`00-meta` rules, index, log · `01-sources` originals · `02-wiki` pages by type (`concepts`, `terms`, `frameworks`, `techniques`, `entities`, `source-notes`, `courses`, `worldviews`, `religions`) · `03-perspectives` Brian's own writing (AI never writes there) · `04-outputs` · `05-prompts` · `06-workflows` · `07-guides` · `08-archive` · `99-attachments` · `site` · `.extracts` source text cache (never cite it). What the site makes goes to `~/REACH-outbox/`.

## Every page

- YAML: `type`, `title` (same as the filename), `aliases`, `status`, `courses`, `sources`, `created`, `updated`, `verified_on` (blank), the type's own properties, and the ten relationships (empty lists allowed).
- One idea per page. Title Case filenames, no special characters but hyphens. An abbreviation is an alias, never a second page.
- **Terms:** a 1–3 sentence definition; Definitions by source when they differ; More on this term. **Frameworks and techniques:** Purpose, Steps, Inputs, Outputs, When to use, Limits, Example. **Source notes:** Summary, Key points, Original (how much was read, page offset), Bias check, Source summary statement.
- Links are `[[wikilinks]]`.

## Status

- The AI's new and changed pages are `draft`. A changed verified page returns to `draft`, and its `verified_on` date moves to `last_verified`.
- **Minor edits keep `verified`:** a source note's lens line; a footnote rating Brian approved; repairing a link, alias or footnote number; formatting. If in doubt, it is not minor. Log each.
- Before a change that returns more than five verified pages to draft, say how many and which.
- `disputed` marks an unresolved contradiction that bears on a claim: the AI proposes, Brian confirms. Small differences of detail are recorded with both citations.

## Citations and ratings

- Every factual claim has a footnote: `[^1]: [[Source - X]], slide 12 (B2).` Source note, precise locator (printed page if there is one), rating. Check each locator against the original. A plain-words summary needs none if every claim in it is cited on the page.
- Ratings are a reliability letter (A–F) and a credibility number (1–6), proposed by the AI from the factors in [[Source Credibility Framework]], with a reason. They rest on evidence, never on worldview.
- **Bias check** on every source note (by [[Bias Check]]): the source's slant, then our reading biases; `bias_check` = the date written, shown as a checkmark in REACH. Brian confirms it when he verifies.

## Language

- Keep three things apart: source information (cited), assumptions (`> [!assumption]`), judgments (`> [!judgment]`). The wiki's judgments state **confidence only**: high, medium, low.
- `> [!judgment] Brian's judgment` only for what Brian stated himself. An AI judgment goes in `> [!assumption] AI-proposed judgment (not Brian's)`.
- Label AI synthesis and made-up examples on the page. Prefer the original over a compilation that quotes it.

## Worldview

- Brian's worldview is the Biblical Christian Worldview Framework ([[Biblical Christian Worldview]]). It is the wiki's only lens. Read the condensed version in `01-sources/worldview/` before analysis, queries or perspectives. It frames questions and judgments; it never changes what a source says.
- Other worldviews and religions are for information, reported fairly from their own sources, and never stated as Brian's.
- Every source note ends with a **Worldview lens** line. Frameworks, techniques, perspectives, outputs, and pages about persons, ethics, purpose or truth claims have a Worldview lens section before Related.

## Relationships

Subject → object, each backed by a cited source; the most specific that fits; no reverse links, except that `contradicts` and `contrasts_with` go on both pages; no new types without Brian.

`is_a` kind of · `part_of` component of · `example_of` real case of · `supports` gives evidence for · `contradicts` cannot both be true (log it; propose `disputed`) · `uses` employs · `precedes` comes before · `defined_in` definition's source note · `contrasts_with` alternative worth comparing · `applies_to` used on

## Review

Item by item unless Brian says batch (or labels several decisions A, B, C). His checks: claims match the source; links and relationships are correct; content is accurate, complete and plain. Sampled verification is for low-risk pages only.

## Log, index and handoff

- **Log every operation** at the top of `00-meta/log.md`: Think, Calculate, Verify, Commit. Keep an entry to about five lines (1,600 characters); lists of files belong in the commit.
- **Search before reading:** `context.py find <words>`, then open only what you need. Search the older log (`00-meta/log/`) and `.extracts/`; never read them whole.
- **To resume:** read `00-meta/session-handoff.md` and the top of the log. Keep the handoff to one page: replace it, do not add to it.
- **Before asking to commit:** run `context.py index`, `context.py rotate` and `context.py budget`, and fix anything over its limit.
- **Commit messages** by an AI carry its attribution line and the `Schema-Read:` line that `context.py start` prints. Git refuses them otherwise.

## Jobs: print the full rules first

Run `python site/tools/context.py rules <job>`. Without Python, read the sections in `00-meta/schema.md`.

| Job | `<job>` | Sections |
| --- | --- | --- |
| Write or change a page | `pages` | 2, 3, 5, 6, 7, 8, 10 |
| Ingest or rate a source | `sources` | 5, 6, 8, 9, 12, 15, 16, 17 |
| Answer a question | `query` | 10, 12, 15 |
| Reviews, statuses, disputes, archive | `review` | 4, 10, 11, 13 |
| Health check, gold questions | `lint` | 3, 4, 8, 9, 12 |
| Site, plugin, diagrams | `site` | 2, 3, 8, 10 |
| Worldview work | `worldview` | 10, 15 |
| Typed relationships | `relations` | the ontology |
| Purpose, privacy, Brian's own work | `privacy` | 1, 14, 17 |
| Change the schema | `change` | 18 |
