<p align="center"><img src="images/reach-logo.png" alt="REACH logo" width="320"></p>

# REACH: a personal intelligence wiki where AI drafts and a human verifies

**REACH** (Repository of Evidence, Analysis, Concepts and Human judgment) is an intelligence knowledge base I designed and run as a student of intelligence at Patrick Henry College. An AI model drafts the pages from source documents I choose; I check every claim before a page counts as part of the wiki. It began as my portfolio project for Strategic AI Literacy and is now my working tool for analysis.

This repository shows the system: the rules, the data model, the tools and the local site. The private vault (696 pages built from course materials and other documents I am not free to publish) stays private.

| 696 pages | 274 verified by me | 202 source notes | 2,949 cited footnotes | 1,184 typed relationships |
| :---: | :---: | :---: | :---: | :---: |

![A verified page in the REACH site: diagram, plain-words summary, connections, relationships and rated sources](images/screenshot-page.png)

## The method: Think, Calculate, Verify

![Every change follows Think, Calculate, Verify](images/workflow.svg)

- **Think (me):** I frame the task and choose the sources.
- **Calculate (AI):** the AI drafts the page, cites every factual claim to a precise page or slide, and proposes a reliability and credibility rating for each source.
- **Verify (me):** I check the claims against the original and approve, revise or reject. Only I can mark a page verified, and rejected drafts are archived, never deleted.
- **Commit:** every operation is logged, and nothing is committed to Git without my approval.

![The review desk: every AI draft waits in a queue, riskiest first, until I check it against its source](images/screenshot-review.png)

## Rules the AI must follow

The rules live in [`00-meta/schema.md`](00-meta/schema.md) (full) and [`00-meta/schema-core.md`](00-meta/schema-core.md) (the short version read every session). The most important ones:

- **Closed world.** Content comes only from sources in the vault. If something is missing, the AI says exactly what is missing instead of filling the gap.
- **Sources are read-only.** The AI never edits the original documents.
- **Every claim is cited and rated.** Footnotes give the source, the exact page or slide, and a reliability letter (A–F) with a credibility number (1–6), in the style of the Admiralty Code.
- **Bias check on every source:** the source's own slant, and the reading biases to watch.
- **Information, assumptions and judgments are kept apart.** Judgments state confidence only (high, medium, low), and an AI judgment is never labeled as mine.
- **Privacy.** No grades, instructor feedback, other students' work or internship material.

The agent instruction files ([`CLAUDE.md`](CLAUDE.md), [`AGENTS.md`](AGENTS.md), [`GEMINI.md`](GEMINI.md)) hold these rules for each AI tool, so the same rules apply whichever model does the drafting.

## How it is organized

![How REACH is organized](images/architecture.svg)

![696 pages, by type](images/pages-by-type.svg)

Each page holds one idea, with YAML properties, `[[wikilinks]]` and footnotes. Templates for every page type are in [`00-meta/templates/`](00-meta/templates/).

## A typed knowledge graph

![1,184 typed relationships](images/relationships.svg)

Pages are linked by ten relationship types (`is_a`, `part_of`, `example_of`, `supports`, `contradicts`, `uses`, `precedes`, `defined_in`, `contrasts_with`, `applies_to`), each backed by a cited source. A `contradicts` link flags the pages for my review. The data model is in [`00-meta/ontology.md`](00-meta/ontology.md).

![The knowledge map: pages colored by type, linked by typed relationships, in 2D or 3D](images/screenshot-map.png)

## A tour of the site

The home page: what REACH is, live counts from the vault, and how many pages are verified.

![The REACH home page](images/screenshot-home.png)

The workbench: structured analytic techniques in four stages, from collecting evidence to producing a brief.

![The analysis workbench](images/screenshot-workbench.png)

An instrument from the workbench, the evidence table: each fact gets its own row with its source, intelligence discipline, intelligence question and rating, and the site can fill the sources from the wiki's citations.

![The evidence table instrument](images/screenshot-evidence-table.png)

The toolbox: study tools, collection, prompt building and the tools that grow and check the wiki.

![The toolbox](images/screenshot-toolbox.png)

## The tools

| Tool | What it does |
| --- | --- |
| [`site/server.py`](site/server.py), [`site/index.html`](site/index.html) | Offline local site: page reader with a citation side panel that opens the source at the cited text, a 3D relationship graph, and a verification workflow. It runs only on `127.0.0.1` and uses no AI. |
| [`site/tools/context.py`](site/tools/context.py) | Search, index rebuild, log rotation and size budgets, so an AI session reads only the pages it needs. |
| [`site/tools/wiki_lint.py`](site/tools/wiki_lint.py) | Read-only health check of the whole vault against the schema. |
| [`site/tools/page_check.py`](site/tools/page_check.py) | Checks the pages changed on a given day: links, footnotes, ratings, and quotes against the source text. |
| [`site/tools/page_builder.py`](site/tools/page_builder.py) | Writes new pages as drafts in the schema format. |
| [`site/tools/lenses.py`](site/tools/lenses.py), [`narint.py`](site/tools/narint.py) | Collect every page's worldview lens into one report; manage a narrative-intelligence (NARINT) collection workspace. |

To run the site: install Python 3, then double-click `REACH.bat` or run `python site/server.py`. This repository holds four sample pages and their source notes ([`02-wiki/`](02-wiki/), [`06-workflows/`](06-workflows/)), all built from public documents; the documents themselves are not included, and links to pages outside the sample show as unresolved.

<!-- ## What I learned
Brian: write this section yourself, in your own words, then remove these comment marks. -->

## How this was built

I designed the method, the rules and the page types, chose every source and verified every page marked verified. The AI models (mainly Claude, through Claude Code) wrote most of the code and drafted the pages under the rules above. Third-party libraries in `site/assets/vendor/` keep their own licenses.
