# CLAUDE.md

This vault is **REACH** (Repository of Evidence, Analysis, Concepts and Human judgment), Brian Doty's personal intelligence LLM Wiki: an Obsidian vault of interlinked markdown pages that the AI drafts from Brian's sources and Brian verifies. It is his portfolio project for SAIL (Strategic AI Literacy) at Patrick Henry College, and a lasting tool for intelligence work. Every change follows **think (Brian) → calculate (AI) → verify (Brian)**.

## Rules

The short rulebook below is read every session. Before a job in its table, print that job's full rules (`python site/tools/context.py rules <job>`) and follow them. The full versions are `00-meta/schema.md` and `00-meta/ontology.md`; they win.

@00-meta/schema-core.md

## Non-negotiables

- **Never modify `01-sources/`.** Do not edit, move or delete anything there; only read it. **One exception:** rename new files to `<Author Name> - <Name of source or file>` and fix every link to them (schema section 5).
- **Every page you write or change is `status: draft`.** The only exception is a minor edit, as schema section 4 defines it.
- **Never set `status: verified`.** Only Brian does that.
- **Review item by item:** one page at a time, then wait for Brian's decision. Switch to batch only if Brian explicitly says so.
- **Archive, don't delete.** Rejected drafts go to `08-archive/` with `status: archived` and `rejected_reason`.
- **Log every operation** in `00-meta/log.md`.
- **Closed world:** wiki content comes only from sources in the vault. Add no outside knowledge. If something is missing, tell Brian exactly what so he can add a source.
- **No internship material**, ever.
- **Ask before every Git commit**, and never push without asking.
- **Ask before opening REACH or Obsidian**, including hidden test runs of the site (schema section 2).

## Worldview

Operate under Brian's worldview, the **Biblical Christian Worldview Framework**: read `01-sources/worldview/Brian Doty - Biblical Christian Worldview Framework Condensed (2026).md` at the start of any session that involves analysis, queries or perspectives, and use the full version for detail. It frames questions and judgments; it never changes what a source says. Label a judgment as Brian's only if he stated it himself; label the AI's as AI-proposed (schema sections 10 and 15).

## Where to start

- To answer a question: `python site/tools/context.py find <words>`, then only the pages you need.
- To resume work: `00-meta/session-handoff.md`, then the top of `00-meta/log.md`.
- Never read `00-meta/log/`, `00-meta/index/` or `.extracts/` whole: search them.
