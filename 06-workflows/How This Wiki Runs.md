---
type: workflow
title: How This Wiki Runs
aliases: []
status: verified
courses: []
sources: []
created: 2026-10-23
updated: 2026-11-12
verified_on: 2026-11-30
use_case: A one-page summary of how every change to the wiki is made, for Brian and for any AI agent working in the vault.
is_a: []
part_of: []
example_of: []
supports: []
contradicts: []
uses: []
precedes: []
defined_in: []
contrasts_with: []
applies_to: []
---

## Purpose

Every change to this wiki follows one loop: **think → calculate → verify**. Brian frames the task, the AI drafts, and Brian approves, revises or rejects. Nothing becomes part of the wiki until Brian approves it. The full rules are in [[schema|the schema]] and [[ontology|the ontology]].

| Step | Who | What happens |
| --- | --- | --- |
| **Think** | Brian | Says what he wants and what matters most |
| **Calculate** | AI | Drafts pages, answers or fixes, all as `status: draft` |
| **Verify** | Brian | Approves, revises or rejects, one item at a time. Only Brian sets `verified`. |

Every run of the loop is recorded in [[log|the log]].

## Steps

### Ingest: adding a source

1. **Think:** Brian puts a file in `01-sources/` and names the 2–3 points that matter most in it.
2. **Calculate:** the AI reads the whole source and proposes a plan (a source note plus the pages to create or update, with their relationships). Brian approves or trims the plan. The AI then drafts the source note, with a proposed Admiralty rating, followed by each page, one at a time. For a weekly course slide deck, follow [[Weekly Deck Ingest]].
3. **Verify:** Brian approves, revises or rejects each page, using [[How to Verify an AI-Drafted Page]]. Rejected pages go to `08-archive/` with the reason. The AI updates [[index|the index]] and the course hub, logs the ingest, and asks before committing.

### Query: asking the wiki a question

1. **Think:** Brian asks a question.
2. **Calculate:** the AI reads the index first, then answers **only from wiki pages**, cites them, and says what the wiki does not contain. Anything from Brian's perspectives is labeled as his judgment.
3. **Verify:** Brian checks the answer. If he wants it kept, it is filed in `04-outputs/` as a draft.

### Lint: the monthly health check

1. **Think:** about once a month, Brian asks for a health check.
2. **Calculate:** the AI looks for broken links, missing properties, uncited claims, orphan pages, duplicates, unresolved contradictions, stale drafts and an out-of-date index. It reports these and proposes fixes, but changes nothing yet.
3. **Verify:** Brian approves fixes one at a time. The approved fixes are applied and logged.

## Rules that never change

- The AI only reads `01-sources/`; it never changes anything there.
- Content comes only from sources in the vault. If something is missing, the AI says exactly what, so Brian can add a source.
- Rejected drafts are archived, never deleted.
- Git commits happen only when Brian says yes.
