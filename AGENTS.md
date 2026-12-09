# AGENTS.md

This file is for any AI agent working in this folder (Codex, Gemini CLI, Claude Code or others).

## What this is

This folder is **REACH** (Repository of Evidence, Analysis, Concepts and Human judgment), Brian Doty's personal intelligence wiki: an Obsidian vault of plain markdown pages with YAML frontmatter. An AI drafts pages from Brian's source files, and Brian verifies them. Nothing becomes part of the wiki until Brian approves it.

## The rules

**Start every session with `python site/tools/context.py start`.** It prints the short rulebook (`00-meta/schema-core.md`), any file over its size limit, and the `Schema-Read:` line that every AI commit message must carry; Git refuses an AI commit without it. Without Python, read `00-meta/schema-core.md` before doing anything. Before a job in its table, read that job's full rules: `python site/tools/context.py rules <job>`, or the listed sections of `00-meta/schema.md` (the full rulebook) and `00-meta/ontology.md` (the ten relationships).

If anything here seems to differ from those files, they win.

## The most important rules, in short

- Only read `01-sources/`; never change anything there, except renaming new files to `<Author Name> - <Name of source or file>` and fixing links to them (schema section 5).
- Every page you write or change gets `status: draft` (except a minor edit, schema section 4). Never set `verified`; only Brian does.
- Present one page at a time for Brian's decision. Archive rejected drafts in `08-archive/`; never delete them.
- Use only sources in this vault. If something is missing, tell Brian what it is.
- Log every operation in `00-meta/log.md`.
- Nothing from Brian's internship, ever.
- Ask before every Git commit or push.
- Ask before opening REACH or Obsidian, including hidden test runs of the site.
- Operate under Brian's worldview, the Biblical Christian Worldview Framework in `01-sources/worldview/` (read the condensed version first). It frames judgments but never changes what a source says; label a judgment as Brian's only if he stated it himself (schema sections 10 and 15).

## Where to start

- To answer a question: `python site/tools/context.py find <words>`, or `00-meta/index.md`.
- To resume work: `00-meta/session-handoff.md`, then the top of `00-meta/log.md`.
