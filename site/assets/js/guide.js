/* REACH app layout: every app has the same frame, a guide on the left (how to start, what to know, keys)
   and the work on the right. The guide can be hidden per app; that choice is kept in this browser only. */

let H = null;
export function initGuide(helpers) { H = helpers; }

const KEY = "reach.guide.hidden";
const hidden = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { return {}; } };

// The guides. Steps say what to do, in order; tips say what is worth knowing; keys are keyboard shortcuts.
export const GUIDES = {
  // ---------------------------------------------------------------- Workbench instruments
  evidence: { name: "Evidence table", where: "workbench", page: "Data Extraction",
    purpose: "Break reports into single numbered facts, each with its source, INT type, the KIQ it answers and its rating.",
    steps: ["Give the product a title: the question these facts answer.", "Add one fact per row. Type it, paste or import a table, or press <b>From the wiki</b> to add every cited sentence of a page.",
      "Press <b>Fill sources</b>. REACH looks each fact up in the wiki and fills in the source note, locator and rating from the citation that says the same thing.",
      "Press <b>Calculate and draw</b>. Fix the duplicate facts it flags.", "Press <b>Add to products</b> to use it in an analytic brief, or save it to the outbox."],
    tips: ["One claim per row: split a sentence that makes two.", "Rating is the Admiralty rating: a letter for the source, a number for the information (B2).", "Sources cited only once are counted, so you can look for corroboration."] },
  sna: { name: "Social network analysis", where: "workbench", page: "Social Network Analysis",
    purpose: "Measure a network of ties: who is central, who brokers between groups, how dense it is.",
    steps: ["Enter one tie per row: From, To and an optional weight.", "Or press <b>From the link chart</b> to reuse its entities, <b>From the wiki</b>, or <b>Import</b> a CSV or Excel file.",
      "Pick what node size shows, then press <b>Calculate and draw</b>.", "Read the table: the top actors for each measure."],
    tips: ["Degree: direct ties. Betweenness: a broker between groups. Closeness: how quickly an actor reaches the rest. Eigenvector: tied to well-tied actors.", "Density near 0 is a loose network; near 1, everyone knows everyone."] },
  link: { name: "Link chart", where: "workbench", page: "Link Analysis",
    purpose: "Entities and their labeled relationships, laid out automatically.",
    steps: ["Enter Entity A, Relationship, Entity B on each row.", "Or press <b>From the wiki</b>, pick a page and how far to reach (one or two steps). REACH adds the wiki's typed relationships.",
      "Press <b>Calculate and draw</b>. The layout is automatic; relationship colors match the wiki's.", "Press <b>Send to network analysis</b> to measure the same network."],
    tips: ["Arrows point from subject to object, as in the wiki (A uses B).", "Keep entity names identical across rows, or they become two nodes."] },
  timeline: { name: "Timeline", where: "workbench", page: "Timeline",
    purpose: "Dated events on one axis, with uncertain dates shown as ranges and gaps shaded.",
    steps: ["Enter Date, Event and Source on each row.", "Or press <b>From the evidence table</b>: REACH finds the dates in your facts.",
      "Dates can be exact (2026-09-25), a month (Sep 2026), a year (2019), a range (2019 to 2021) or approximate (c. 2020, 2020?).", "Press <b>Calculate and draw</b>. Uncertain dates are bars; unusually long gaps are shaded."],
    tips: ["A gap is shaded when it is more than twice the usual time between events.", "Rows with no readable date are listed, not dropped silently."] },
  source: { name: "Source scoring", where: "workbench", page: "Schum-Morris Method",
    purpose: "Score human sources on competence, veracity, objectivity and sensitivity, and get a proposed Admiralty rating.",
    steps: ["One human source per row.", "For each attribute, count the Schum-Morris questions that favor it (+) and disfavor it (−). Leave the rest blank: they count as unanswered.",
      "Press <b>Calculate and draw</b>: sources are ranked, and each gets a proposed reliability letter and credibility number.", "Treat the proposal as a starting point. The rating is yours."],
    tips: ["Questions per attribute: competence 5, veracity 10, objectivity 5, sensitivity 5.", "A number 1 (confirmed by other sources) is never proposed: only corroboration earns it."] },
  toulmin: { name: "Toulmin argument", where: "workbench", page: "Toulmin Argument",
    purpose: "Lay out an argument: claim, data, warrant, backing, qualifier and rebuttal.",
    steps: ["Write the claim, then the data behind it (one item per line).", "Add the warrant (why the data supports the claim) and its backing.", "Add the qualifier and the rebuttal: when the claim would not hold.",
      "Pick the ACH hypothesis the rebuttal affects. ACH then lists it.", "Press <b>Calculate and draw</b>."],
    tips: ["A strong rebuttal is a test you can run, not a vague doubt."] },
  ach: { name: "Analysis of Competing Hypotheses", where: "workbench", page: "Analysis of Competing Hypotheses",
    purpose: "Heuer's matrix: weigh evidence against every hypothesis at once, and look for what disproves.",
    steps: ["Name two to five hypotheses. Include a deception hypothesis if deception is possible.", "List the evidence down the side. Mark each hypothesis ++, +, N, − or −− (strongly consistent to strongly inconsistent).",
      "Give each item a credibility: high, medium or low, a rating such as B2, or the name of a source you scored in Source scoring.",
      "Turn on <b>Weight by credibility</b> to count weaker evidence less.", "Press <b>Calculate and draw</b>. Read the ranking, the greyed non-diagnostic items and the sensitivity check."],
    tips: ["Work across each row, not down each column.", "Non-diagnostic: an item with the same mark for every hypothesis. It cannot tell them apart.", "Sensitivity: the items whose removal alone changes the leading hypothesis. Check those first."] },
  dmatrix: { name: "Deception matrix", where: "workbench", page: "Deception Matrix",
    purpose: "Lay out a possible deception on the reveal/conceal × true/false grid.",
    steps: ["One element per row: what is shown or hidden.", "Mark it Reveal or Conceal, True or False, and its channel.", "In Hypothesis, name the ACH hypothesis it would support (H1–H5). ACH then lists it.",
      "Press <b>Calculate and draw</b>. Turn on the overlay for the counterdeception questions."],
    tips: ["An empty cell is a question: what must the deceiver be doing there?"] },
  kac: { name: "Key Assumptions Check", where: "workbench", page: "Key Assumptions Check",
    purpose: "List the assumptions a judgment rests on, rate each, and say what would prove it wrong.",
    steps: ["Put the analytic line (the judgment) in the product title.", "One assumption per row. Rate it solid, caveated or unsupported.", "Say why it must be true, what would prove it wrong, and the effect on the judgment.",
      "Press <b>Calculate and draw</b>: unsupported assumptions become a list of sources to find.", "Add to products. In the analytic brief, <b>From assumption checks</b> carries the assumptions and the sources to find."],
    tips: ["Unsupported means no source in hand, not false."] },
  chart: { name: "Chart", where: "workbench", page: null,
    purpose: "A bar, line or scatter chart from a table, with its source line under it.",
    steps: ["Copy a table in Excel or Google Sheets (headings in the first row) and paste it in the paste box. Or type Label, Value, Series rows.", "Write the source line: where the numbers come from. A chart without one is not saved.",
      "Pick bar, line or scatter, then <b>Calculate and draw</b>."],
    tips: ["Several value columns become several series (five at most).", "ICD 203's ninth standard: effective visual information."] },
  grid: { name: "PMESII × ASCOPE grid", where: "workbench", page: "PMESII",
    purpose: "Describe an operational environment: the systems across, the civil considerations down.",
    steps: ["Name the environment, or pick a saved one.", "Write in a cell, and cite a wiki page in it with [[Page name]], or click a cell and use <b>Link a page</b>.",
      "Shaded cells are empty: gaps in coverage. Cells flagged red have notes but no cited page.", "Press <b>Save to outbox</b>."],
    tips: ["The totals beside each row and under each column show where coverage is thin.", "Turn on PMESII-PT to add physical environment and time."] },
  abrief: { name: "Analytic brief", where: "workbench", page: null,
    purpose: "Combine workbench products into a brief in the INT 423 or ICD 203/206 format, checked before export.",
    steps: ["Make products in the instruments first and add them to products.", "Pick the format. Fill in the header and the key judgments: “We assess with … confidence that …”.",
      "Pull work in: <b>From evidence tables</b> (sources), <b>From assumption checks</b> (assumptions and sources to find).", "Tick the products to include as figures.",
      "Fix what the checks flag, then print or save. REACH runs the checks again before export."],
    tips: ["Language: a confidence level and a likelihood term never in one sentence.", "Every judgment is labeled with its confidence; every source a product cites is carried into the source list."] },
  // ---------------------------------------------------------------- Toolbox
  brief: { name: "Slide brief", where: "workbench", page: null,
    purpose: "Turn wiki pages into a slide brief sized to your time, with a speaking outline.",
    steps: ["Search the wiki and add pages, in the order you want them.", "Pick a length.", "Check the deck plan. Open <b>Speaking outline</b> to choose points and edit what you will say.",
      "Press <b>Rehearse</b>: a timer runs for each slide and reports planned against actual.", "Present (press N for speaker notes), or export: Deck PDF, Notes pages PDF, PowerPoint or the outline."],
    keys: [["← →", "move between slides"], ["N", "speaker notes"], ["T", "start or pause the timer"], ["F", "full screen"], ["Esc", "close"]],
    tips: ["Every word comes from the chosen pages; slides from draft pages are marked."] },
  study: { name: "Study tool", where: "toolbox", page: null,
    purpose: "Cards and quizzes from the wiki's terms, concepts and gold questions, with citations.",
    steps: ["Choose the deck: course, module or class, and card type.", "Pick a mode: flashcards, reverse, multiple choice, fill in the blank, or which source defined it.",
      "Press <b>Start</b>. Mark each card Knew it or Missed it.", "Press <b>Weak cards</b> for a round of the cards you miss most.", "The chart shows your sessions day by day."],
    keys: [["Space", "show the answer"], ["1", "missed it"], ["2", "knew it"]],
    tips: ["A card you know comes back later; one you miss comes back today.", "Draft cards are marked: their text is not verified yet."] },
  worldview: { name: "Worldview", where: "toolbox", page: "Biblical Christian Worldview",
    purpose: "The four worldview questions side by side, every Worldview lens in the wiki, and the pages still missing one.",
    steps: ["Read the four questions: Brian's answers, and others for information.", "Browse the lenses; filter by page type or words.", "Open <b>Missing a lens</b> to see the pages that need one and do not have it.",
      "To ask the framework a question, say to Claude Code: <code>Ask the worldview framework: …</code>"],
    tips: ["Needed on: source notes (a lens line), frameworks, techniques, perspectives and outputs (a section)."] },
  narint: { name: "NARINT", where: "toolbox", page: null,
    purpose: "Narrative intelligence collected in a Claude Code conversation, read and filtered here offline.",
    steps: ["Collect in Claude Code: <code>Run NARINT on these links: …</code>", "Filter by narrative, worldview stance or date.", "Read the timeline: how each narrative grows or fades over time.", "Open an item for its claims, quotes and worldview reading."],
    tips: ["What the items say is not wiki content. Narratives and readings are the AI's analysis, labeled."] },
  youtube: { name: "YouTube", where: "toolbox", page: null,
    purpose: "Watch a video, get its transcript, mark what matters, and package it to review as a source.",
    steps: ["Paste a YouTube link and press <b>Open</b>, or add it to the watch list for later.", "Open a video from the list to watch it and work on it.", "Remove a video, or clear them all, when you are done."],
    tips: ["This is the one tool that uses the internet, and only after you press a button.", "Transcripts stay on this laptop and never go to GitHub."] },
  ytvideo: { name: "YouTube", where: "toolbox", page: null,
    purpose: "Watch, transcribe, mark and package one video.",
    steps: ["Press <b>Load player</b>.", "Press <b>Get transcript</b> (from captions, or from the sound), or paste one.", "Jump by chapter; highlight lines (H), add claims (C) and notes (N).",
      "Check each claim, then <b>Send to the evidence table</b>.", "Rate the source and <b>Save package</b>. REACH proposes the file name and the source note's name."],
    keys: [["K / Space", "play, pause"], ["J / L", "10 s back, forward"], ["← →", "5 s"], ["< >", "slower, faster"], ["1–8", "speed 0.25× to 2×"], ["[ ]", "previous, next chapter"], ["H", "highlight line"], ["C", "claim"], ["N", "note"], ["/", "search"]],
    tips: ["Click outside the video first: while it has the focus, YouTube's own keys apply."] },
  prompt: { name: "Prompt builder", where: "toolbox", page: "Universal Prompt Framework",
    purpose: "Fill in the Universal Prompt Framework for any AI engine, keep a library, and compare engine versions.",
    steps: ["Fill in the brief: objective, audience, inputs, output, constraints.", "Press <b>Save to library</b> and name it. Load or copy it later from the library.",
      "Under <b>Engines</b>, tick the engines to compare. Each column is the prompt for that engine to run.", "Paste what each engine returns into its column to compare the versions side by side."],
    tips: ["This page calls no AI. The prompt-builder skill runs the engines in a conversation."] },
  ingest: { name: "Weekly deck ingest", where: "toolbox", page: null,
    purpose: "See which slides of a course deck have wiki pages citing them, and which do not.",
    steps: ["Pick a deck (a slides source note).", "Green slides are cited by wiki pages; grey ones are not yet. Click a slide to see the pages that cite it.", "To ingest the rest, say to Claude Code: <code>Ingest class N</code>"],
    tips: ["Slides set aside on purpose (logistics, exercises) stay grey; that is expected."] },
  verify: { name: "Review desk", where: "toolbox", page: "How to Verify an AI-Drafted Page",
    purpose: "Every page the AI drafts waits here until you check it against its source.",
    steps: ["Start at the top: the queue puts the riskiest pages first, with the reasons.", "Press <b>Review</b> to open a page. A page returning to review shows only what changed since you last verified it.",
      "Click each citation to check the claim at its locator.", "Tick the three checks and verify, one page at a time."],
    tips: ["Risk rises with health flags, low-rated sources, disputes, pages that depend on it, and changes since verification.", "The chart counts your verifications by week."] },
  map: { name: "Knowledge map", where: "toolbox", page: null,
    purpose: "Explore the wiki as a graph and find the paths between two ideas.",
    steps: ["Type two ideas under <b>Connect two ideas</b> and press <b>Find path</b>.", "Turn page types on or off under <b>Layers</b>; narrow by course or status under <b>Filters</b>.", "Click a node to select it; shift-click for several; double-click to open the page.", "Switch to 3D, or press Focus lock to show only the selection and its neighbors."],
    keys: [["Scroll", "zoom"], ["Drag", "pan or move a node"], ["Esc", "clear the selection"]],
    tips: ["Typed relationships are colored; plain links are dashed."] },
};

// The page frame: guide on the left, work on the right.
export function toolPage(key, main, o = {}) {
  const g = GUIDES[key] || { name: key, steps: [] }, { esc, byTitle, pageLink } = H;
  const off = !!hidden()[key], wk = g.where === "workbench";
  const crumbs = o.crumbs || (wk ? [["#/workbench", "Workbench"]] : [["#/toolbox", "Toolbox"]]);
  const pg = g.page && byTitle(g.page);
  return `<div class="tool ${off ? "guide-off" : ""}" data-tool="${esc(key)}">
    <aside class="tool-guide" aria-label="How to use ${esc(g.name)}">
      <button class="tg-toggle" type="button" data-guide="${esc(key)}" aria-expanded="${!off}" title="${off ? "Show the guide" : "Hide the guide"}"><span class="tg-ico">${off ? "»" : "«"}</span><span class="tg-lab">${off ? "Guide" : "Hide guide"}</span></button>
      <div class="tg-body">
        <div class="eyebrow">${crumbs.map(([h, t]) => `<a href="${h}">${esc(t)}</a>`).join(" / ")}</div>
        <h1>${esc(o.title || g.name)}</h1>
        <p class="tg-purpose">${g.purpose || ""}</p>
        ${o.before || ""}
        ${g.steps.length ? `<div class="tg-h">Start here</div><ol class="tg-steps">${g.steps.map(s => `<li>${s}</li>`).join("")}</ol>` : ""}
        ${g.keys ? `<div class="tg-h">Keys</div><dl class="tg-keys">${g.keys.map(([k, d]) => `<dt><kbd>${esc(k)}</kbd></dt><dd>${esc(d)}</dd>`).join("")}</dl>` : ""}
        ${g.tips && g.tips.length ? `<div class="tg-h">Good to know</div><ul class="tg-tips">${g.tips.map(t => `<li>${t}</li>`).join("")}</ul>` : ""}
        ${pg ? `<div class="tg-h">In the wiki</div><p class="small">${pageLink(pg)}</p>` : ""}
        ${o.after || ""}
      </div>
    </aside>
    <div class="tool-main" id="toolMain">${main}</div>
  </div>`;
}

// one listener for every guide toggle
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-guide]"); if (!b) return;
  const tool = b.closest(".tool"), key = b.dataset.guide, h = hidden(), off = !tool.classList.contains("guide-off");
  tool.classList.toggle("guide-off", off); h[key] = off;
  try { localStorage.setItem(KEY, JSON.stringify(h)); } catch (x) { /* not kept */ }
  b.setAttribute("aria-expanded", String(!off)); b.title = off ? "Show the guide" : "Hide the guide";
  b.querySelector(".tg-ico").textContent = off ? "»" : "«"; b.querySelector(".tg-lab").textContent = off ? "Guide" : "Hide guide";
  window.dispatchEvent(new Event("resize"));   // maps and charts re-measure
});
