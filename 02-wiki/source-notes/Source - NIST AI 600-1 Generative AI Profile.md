---
type: source-note
title: Source - NIST AI 600-1 Generative AI Profile
aliases:
  - NIST AI 600-1
  - Generative AI Profile
status: draft
courses: []
sources: []
created: 2026-11-14
updated: 2026-12-01
verified_on:
source_type: report (technical standard profile)
author: National Institute of Standards and Technology
originator: "U.S. Department of Commerce, NIST (Trustworthy and Responsible AI series)"
date_published: 2024-07
date_accessed: 2026-11-14
course:
original_file: 01-sources/external/NIST - AI 600-1 Generative Artificial Intelligence Profile (2024).pdf
page_offset: 4
reliability: A
credibility: 2
rating_rationale: "Official NIST guidance, the U.S. government's technical reference on generative-AI risk; reliable, though a voluntary profile, not a rule for the IC."
bias_check: 2026-12-01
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

# Source - NIST AI 600-1 Generative AI Profile

## Summary

NIST AI 600-1, *Artificial Intelligence Risk Management Framework: Generative Artificial Intelligence Profile* (July 2024). It describes risks that are unique to or made worse by generative AI and lists actions organizations can take to manage them, as a companion to the NIST AI Risk Management Framework.

## Key points

- **Confabulation** is "the production of confidently stated but erroneous or false content (known colloquially as 'hallucinations' or 'fabrications') by which users may be misled or deceived" (risk 2, p. 4).
- **The same list** opens with CBRN information or capabilities (risk 1) and continues with dangerous, violent or hateful content (risk 3) (p. 4).
- **Harmful bias or homogenization** (risk 6, p. 4; section 2.6, p. 8); **automation bias**, "excessive deference to automated systems" (section 2.7, p. 9); **deepfakes**, "synthetic audiovisual content and photorealistic images" (p. 10).

## Original

- File: [[NIST - AI 600-1 Generative Artificial Intelligence Profile (2024).pdf]]; the risk list is on [[NIST - AI 600-1 Generative Artificial Intelligence Profile (2024).pdf#page=8|p. 4]]
- Read in full (2026-12-01, for the bias check). Printed page = PDF page − 4.

## Bias check

By [[Bias Check]] (2026-12-01). Part A, the source's slant:

- **Source's slant:** a voluntary companion to the AI RMF, written under Executive Order 14110 (p. 1) through a public working group whose focus "was limited to four primary considerations" (p. 2). It chooses to cover only "risks for which there is an existing empirical evidence base," leaving out "speculative risks" (p. 3), and it states its values openly, for example in teams that "reflect demographic diversity" (MAP 1.2, p. 23). It is candid about limits: "the generally immature state of the science of AI measurement and safety today" (p. 3), and "Formal channels do not currently exist to report and document AI incidents" (p. 52).
- **Manipulability:** low; a NIST publication with a DOI, approved by its editorial review board (PDF pp. 1, 3). Its risk sections cite few sources in the text: claims such as the "300 roundtrip flights" estimate (p. 8) and the Pentagon blast image (p. 10) must be traced through an unkeyed reference list that mixes peer-reviewed papers, preprints, vendor blogs and press reports (Appendix B, pp. 54–60).
- **Motive to mislead:** none found.

Part B, our reading:

- **Reading biases to watch:** [[Automation Bias]]: it warns that people "may over-rely on GAI systems or may unjustifiably perceive GAI content to be of higher quality than that produced by other sources" (p. 9); that warning applies to REACH's AI drafting. [[Persistent Impression Bias]]: it was written under Executive Order 14110, which [[Source - Executive Order 14179]] revoked (sec. 5(a)); its suggested actions are not current federal policy. [[Consistency Bias]]: it is the parent framework's companion, so its agreement with [[Source - NIST AI 100-1 AI Risk Management Framework]] is one program speaking twice. **Worldview question:** nothing in it is being made to fit the framework; it frames harm as risk to be managed within an organization's tolerance, where the framework grounds harm in persons, as the Worldview lens notes; no conflict found.

## Source summary statement

- **Strengths:** the U.S. government's own definition of confabulation, naming "hallucination" as the common term.
- **Weaknesses:** the profile is voluntary guidance, and it is not written for intelligence work.
- **Corroborates:** [[Source - Lewis Retrieval-Augmented Generation]], which says language models "may produce 'hallucinations'."
- **Worldview lens:** it names the harms of false and manipulative output, which agrees with the framework's commitment to "truthfulness" and human dignity; it grounds harm in risk, where the framework grounds it in persons made in God's image. This is Brian's lens applied by the AI for his review, not a claim of the source.
- **Rating: A2.**
