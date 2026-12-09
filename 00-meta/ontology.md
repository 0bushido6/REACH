---
type: ontology
title: Wiki Ontology
version: "1.0"
status: draft
created: 2026-10-20
updated: 2026-11-12
---

# Wiki Ontology (v1.0)

This file defines the ten typed relationships that connect wiki pages. It works alongside `00-meta/schema.md`. Plain links in a page's body mean only loose association; a typed relationship is a specific, checkable claim about how two pages connect.

## How relationships are written

- Each relationship is a property in the page's frontmatter, holding a list of links. Empty lists are allowed.
- A relationship is written on the page it describes (the **subject**) and points to the other page (the **object**). Read it as a sentence: *subject — relation — object*.
- Do not write the reverse relationship on the other page; Obsidian's backlinks show it. **Exception:** `contradicts` and `contrasts_with` work both ways, so they are written on both pages.

Example, on the page `Analysis of Competing Hypotheses`:

```yaml
is_a:
  - "[[Structured Analytic Technique]]"
uses:
  - "[[Diagnosticity of Evidence]]"
defined_in:
  - "[[Source - SAIL Module 4 Slides]]"
```

The examples below show how each relationship is used. They are not wiki content; they illustrate structure only.

## The ten relationships

### 1. `is_a`
- **Meaning:** the subject is a kind or type of the object.
- **Direction:** specific → general. One way.
- **Example:** `Analysis of Competing Hypotheses` is_a `Structured Analytic Technique`.

### 2. `part_of`
- **Meaning:** the subject is a component, stage or section of the object.
- **Direction:** part → whole. One way.
- **Example:** `Collection` part_of `Intelligence Cycle`.

### 3. `example_of`
- **Meaning:** the subject is a concrete instance or case that illustrates the object.
- **Direction:** instance → idea. One way.
- **Example:** a case-study entity page on a failed intelligence estimate example_of `Groupthink`.
- **Not to be confused with `is_a`:** use `is_a` for categories (a technique is a kind of SAT) and `example_of` for real cases or instances (an event that illustrates a concept).

### 4. `supports`
- **Meaning:** the subject gives evidence or reasoning in favor of the object (a claim, principle or practice).
- **Direction:** evidence or argument → what it backs. One way.
- **Example:** `Cognitive Debt` supports `Human Verification of AI Output`.

### 5. `contradicts`
- **Meaning:** the subject makes a claim that cannot be true at the same time as a claim in the object.
- **Direction:** both ways. Written on both pages.
- **Example:** `Source - Article A` (an AI tool's error rate is 5%) contradicts `Source - Article B` (the same tool's error rate is 20%).
- **Special rule:** see Rule 2 below.
- **Not for small factual discrepancies.** When sources differ on a detail (a date, a document number, a count), record both versions on the page instead; see the schema, section 4.

### 6. `uses`
- **Meaning:** the subject employs the object as a method, tool, input or step.
- **Direction:** user → thing used. One way.
- **Example:** `Target Development` uses `Link Analysis`.

### 7. `precedes`
- **Meaning:** the subject comes before the object in a process, sequence or timeline.
- **Direction:** earlier → later. One way.
- **Example:** `Collection` precedes `Processing and Exploitation`.

### 8. `defined_in`
- **Meaning:** the subject's definition comes from the object, which is always a source note.
- **Direction:** page → source note. One way.
- **Example:** `Analytic Standards` defined_in `Source - ICD 203`.
- **Note:** on `term` pages this is also the required `defined_in` property (one property, not two). If several sources define the subject, list them all.

### 9. `contrasts_with`
- **Meaning:** the subject and object are meaningful alternatives or opposites that are worth comparing. They do not conflict; both can be true.
- **Direction:** both ways. Written on both pages.
- **Example:** `HUMINT` contrasts_with `SIGINT`.
- **Not to be confused with `contradicts`:** `contrasts_with` compares two ideas; `contradicts` means two claims cannot both be true.

### 10. `applies_to`
- **Meaning:** the subject is used on, governs, or is relevant to the object (a domain, situation, activity or group).
- **Direction:** principle or method → where it applies. One way.
- **Example:** `ODNI Principles of Professional Ethics` applies_to `IC AI Usage`.

## Rules

1. **Use the most specific relation that fits.** If a page could be linked with `uses` or with a plain body link, use `uses`. If none of the ten fits, use a plain body link, never a near-miss relation.
2. **`contradicts` always triggers two things:** a note in `00-meta/log.md`, and a check on whether the pages should be marked `disputed` (see the schema, section 4). The AI proposes `disputed`; Brian decides.
3. **Relationships need a basis.** Each typed relationship should be backed by a source cited on the subject page. If no source supports it, the AI does not add it and tells Brian what is missing.
4. **Brian verifies every relationship** as part of checklist item (b) in the schema, section 11.
5. **No new relation types without Brian.** The AI may propose a new relationship type to Brian, with its meaning, direction and an example. It never adds one itself. Approved additions raise this file's version and are logged with operation `schema`.

## Changelog

| Version | Date | Change |
| --- | --- | --- |
| 0.1 | 2026-10-20 | First draft (Phase 1). |
| 1.0 | 2026-11-07 | `contradicts` is not used for small factual discrepancies (schema section 4). Approved by Brian with schema v1.0. |
