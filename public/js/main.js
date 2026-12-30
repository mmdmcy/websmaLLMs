// Entry point: holds the page state, loads the feeds and wires the controls.
import { html, setHtml } from "./html.js";
import { icon } from "./icons.js";
import { formatDate } from "./format.js";
import {
  AGENT_HARNESS_PATH,
  REASONING_EFFORT_PATH,
  SESSION_PATH,
  errorMessage,
  fetchJson,
  parseAgentHarness,
  parseReasoningEfforts,
  parseSession,
} from "./data.js";
import { clearLazy, handleLazyToggle, panelHeading, reloadButton } from "./parts.js";
import { agentHarnessPanel, reasoningEffortPanel } from "./feeds.js";
import {
  benchmarkMatrix,
  dataArchivePanel,
  environmentPanel,
  leaderboardPanel,
  leaderboardRows,
  overviewPanel,
  performancePanel,
} from "./session.js";
import {
  EVALUATION_PAGE_SIZE,
  SAMPLE_PAGE_SIZE,
  evaluationExplorer,
  evaluationItems,
  evaluationMoreButton,
  evaluationSlice,
  filterSamples,
  sampleCounts,
  sampleExplorer,
  sampleItems,
  sampleMoreButton,
  sampleRecords,
  sampleSlice,
  sortEvaluations,
} from "./explorers.js";

const $ = (id) => document.getElementById(id);

const DEFAULT_FILTERS = { search: "", model: "all", benchmark: "all", outcome: "all" };

const state = {
  session: { data: null, source: null, loadedAt: null, isLoading: true, error: null },
  agentHarness: { summary: null, source: null, isLoading: true, error: null },
  reasoning: { summary: null, source: null, isLoading: true, error: null },
  leaderboardSearch: "",
  filters: { ...DEFAULT_FILTERS },
  visibleSamples: SAMPLE_PAGE_SIZE,
  visibleEvaluations: EVALUATION_PAGE_SIZE,
  // Derived from the loaded session once, then reused by the filters.
  derived: null,
};

let sessionRequestId = 0;
let sessionAbort = null;
const feedRequestIds = { agentHarness: 0, reasoning: 0 };

function deriveSession(session) {
  const leaderboard = session.leaderboard;
  const catalogKeys = [...new Set((session.catalog?.selected_benchmarks ?? []).map((entry) => entry?.key).filter(Boolean))];
  const benchmarkOptions = catalogKeys.length > 0
    ? catalogKeys
    : [...new Set(session.evaluations.map((evaluation) => evaluation.benchmark_name).filter(Boolean))].sort();
  return {
    benchmarkOptions,
    modelOptions: [...new Set(leaderboard.map((row) => row.model_name))].sort(),
    records: sampleRecords(session.evaluations),
    sortedEvaluations: sortEvaluations(session.evaluations),
  };
}

// ---- rendering ----------------------------------------------------------

function renderHero() {
  const { data, source } = state.session;
  setHtml($("hero-meta"), html`<span>${source?.kind === "imported" ? "manual import" : "synced session"}</span><span>${data?.run.run_id ?? "no session loaded"}</span>`);
  setHtml($("hero-status"), html`
    <div><span class="status-label">Source</span><span class="status-value">${source?.label ?? SESSION_PATH}</span></div>
    <div><span class="status-label">Schema</span><span class="status-value">${data?.schema_version ?? "waiting"}</span></div>
    <div><span class="status-label">Exported</span><span class="status-value">${formatDate(data?.exported_at)}</span></div>`);
}

function renderSessionStatus() {
  const { data, source, loadedAt, isLoading, error } = state.session;
  const parts = [];
  if (error) {
    parts.push(html`<section class="panel panel--warning" role="alert">
      <div class="panel-heading panel-heading--space">
        <div class="panel-heading__title">${icon("fileJson")}<h2>Session load warning</h2></div>
        ${reloadButton("reload-session", "Retry synced session")}
      </div>
      <p>${error}</p>
      ${data ? html`<p class="helper-copy">Showing preserved session from <strong>${source?.label ?? SESSION_PATH}</strong>${loadedAt ? ` (loaded ${formatDate(loadedAt)})` : ""}.</p>` : ""}
      <p class="helper-copy">
        You can still import any exported bundle manually. The expected file is \`website_exports/latest/session.json\` or the
        mirrored \`websmaLLMs/public/data/latest-session.json\`.
      </p>
    </section>`);
  }
  if (isLoading && !data) {
    parts.push(html`<section class="panel panel--centered" role="status">
      <div class="panel-heading">${icon("refreshCw", 18, "spin")}<h2>Loading benchmark session</h2></div>
      <p>Fetching \`/data/latest-session.json\` and validating the export contract.</p>
    </section>`);
  }
  if (!isLoading && !data) {
    parts.push(html`<section class="panel panel--centered" role="status">
      ${panelHeading("database", "No session loaded")}
      <p>
        Export a benchmark run from \`smaLLMs\`, or import a \`session.json\` file directly. The benchmark repo mirrors the latest
        session to \`websmaLLMs/public/data/latest-session.json\` by default when the sibling repo exists.
      </p>
      ${reloadButton("reload-session", "Retry synced session")}
    </section>`);
  }
  setHtml($("session-status"), parts);
}

function renderAgentHarness() {
  clearLazy("agent-harness");
  const feed = state.agentHarness;
  setHtml($("agent-harness"), agentHarnessPanel({ ...feed, sourceLabel: feed.source ?? AGENT_HARNESS_PATH }));
}

function renderReasoning() {
  clearLazy("reasoning");
  const feed = state.reasoning;
  setHtml($("reasoning"), reasoningEffortPanel({ ...feed, sourceLabel: feed.source ?? REASONING_EFFORT_PATH }));
}

function filteredLeaderboard() {
  const search = state.leaderboardSearch.trim().toLowerCase();
  const rows = state.session.data.leaderboard;
  return search ? rows.filter((row) => row.model_name.toLowerCase().includes(search)) : rows;
}

function filteredSamples() {
  return filterSamples(state.derived.records, state.filters);
}

function renderSession() {
  clearLazy("session");
  clearLazy("evaluations");
  clearLazy("samples");
  const session = state.session.data;
  if (!session) {
    setHtml($("session"), "");
    return;
  }
  const derived = state.derived;
  setHtml($("session"), [
    overviewPanel(session, state.session.source?.label ?? SESSION_PATH),
    performancePanel(session.models),
    leaderboardPanel(filteredLeaderboard(), derived.benchmarkOptions, state.leaderboardSearch),
    benchmarkMatrix(session.leaderboard, derived.benchmarkOptions),
    evaluationExplorer(derived.sortedEvaluations, state.visibleEvaluations),
    sampleExplorer({
      filters: state.filters,
      modelOptions: derived.modelOptions,
      benchmarkOptions: derived.benchmarkOptions,
      filtered: filteredSamples(),
      visible: state.visibleSamples,
    }),
    environmentPanel(session),
    dataArchivePanel(session),
  ]);
}

function renderSamples() {
  clearLazy("samples");
  const filtered = filteredSamples();
  setHtml($("sample-counts"), sampleCounts(filtered.length, state.visibleSamples));
  setHtml($("sample-items"), sampleItems(filtered, state.visibleSamples));
}

function appendNodes(container, markup) {
  if (!container) return null;
  const tpl = document.createElement("template");
  setHtml(tpl.content, markup);
  const firstNew = tpl.content.firstElementChild;
  container.append(tpl.content);
  return firstNew;
}

function appendSamples(prevVisible) {
  const filtered = filteredSamples();
  const list = $("sample-list");
  if (!list) {
    renderSamples();
    return;
  }
  setHtml($("sample-counts"), sampleCounts(filtered.length, state.visibleSamples));
  const firstNew = appendNodes(list, sampleSlice(filtered, prevVisible, state.visibleSamples));
  setHtml($("sample-more"), sampleMoreButton(filtered.length, state.visibleSamples));
  firstNew?.querySelector("summary")?.focus();
}

function appendEvaluations(prevVisible) {
  const sorted = state.derived.sortedEvaluations;
  const list = $("evaluation-list");
  if (!list) {
    clearLazy("evaluations");
    setHtml($("evaluation-items"), evaluationItems(sorted, state.visibleEvaluations));
    return;
  }
  const firstNew = appendNodes(list, evaluationSlice(sorted, prevVisible, state.visibleEvaluations));
  setHtml($("evaluation-more"), evaluationMoreButton(sorted.length, state.visibleEvaluations));
  firstNew?.querySelector("summary")?.focus();
}

// ---- loading ------------------------------------------------------------

function commitSession(data, derived, source) {
  Object.assign(state.session, { data, source, loadedAt: new Date().toISOString(), error: null });
  state.derived = derived;
  state.leaderboardSearch = "";
  state.filters = { ...DEFAULT_FILTERS };
  state.visibleSamples = SAMPLE_PAGE_SIZE;
  state.visibleEvaluations = EVALUATION_PAGE_SIZE;
}

async function loadSession(readSession, source, keepOnError, abortController) {
  const requestId = ++sessionRequestId;
  sessionAbort?.abort();
  sessionAbort = abortController ?? null;

  state.session.isLoading = true;
  renderSessionStatus();
  try {
    const nextData = await readSession();
    if (requestId !== sessionRequestId) return;
    const nextDerived = deriveSession(nextData);
    commitSession(nextData, nextDerived, source);
    renderSession();
  } catch (error) {
    if (requestId !== sessionRequestId || error?.name === "AbortError") return;
    state.session.error = errorMessage(error, keepOnError ? "Unknown import error." : "Unknown session loading error.");
    if (!keepOnError && !state.session.data) {
      Object.assign(state.session, { data: null, source: null });
      state.derived = null;
      renderSession();
    }
  } finally {
    if (requestId === sessionRequestId) {
      state.session.isLoading = false;
      renderHero();
      renderSessionStatus();
    }
  }
}

function reloadSession() {
  const controller = new AbortController();
  return loadSession(() => fetchJson(SESSION_PATH, parseSession, controller.signal), { kind: "synced", label: SESSION_PATH }, true, controller);
}

async function importSession(file) {
  await loadSession(async () => parseSession(JSON.parse(await file.text())), { kind: "imported", label: file.name }, true, null);
}

async function loadFeed(feedKey, feed, path, parse, render, what) {
  const requestId = ++feedRequestIds[feedKey];
  feed.isLoading = true;
  render();
  try {
    const summary = await fetchJson(path, parse);
    if (requestId !== feedRequestIds[feedKey]) return;
    const previous = { ...feed };
    Object.assign(feed, { summary, source: path, error: null, isLoading: false });
    try {
      render();
    } catch (renderError) {
      Object.assign(feed, previous, {
        summary: previous.summary ?? null,
        error: errorMessage(renderError, `Could not render ${what} data.`),
        isLoading: false,
      });
      render();
    }
  } catch (error) {
    if (requestId !== feedRequestIds[feedKey]) return;
    Object.assign(feed, { error: errorMessage(error, `Unknown ${what} loading error.`), isLoading: false });
    render();
  }
}

const reloadAgentHarness = () =>
  loadFeed("agentHarness", state.agentHarness, AGENT_HARNESS_PATH, parseAgentHarness, renderAgentHarness, "agent harness");
const reloadReasoning = () =>
  loadFeed("reasoning", state.reasoning, REASONING_EFFORT_PATH, parseReasoningEfforts, renderReasoning, "reasoning-effort");

// ---- controls -----------------------------------------------------------

const ACTIONS = {
  "reload-session": reloadSession,
  "reload-agent-harness": reloadAgentHarness,
  "reload-reasoning": reloadReasoning,
  "more-evaluations": () => {
    const prev = state.visibleEvaluations;
    state.visibleEvaluations += EVALUATION_PAGE_SIZE;
    appendEvaluations(prev);
  },
  "more-samples": () => {
    const prev = state.visibleSamples;
    state.visibleSamples += SAMPLE_PAGE_SIZE;
    appendSamples(prev);
  },
  "clear-leaderboard-filter": () => {
    state.leaderboardSearch = "";
    const input = $("leaderboard-filter");
    if (input) input.value = "";
    setHtml($("leaderboard-rows"), leaderboardRows(filteredLeaderboard(), state.derived.benchmarkOptions));
    input?.focus();
  },
  "clear-sample-filters": () => {
    state.filters = { ...DEFAULT_FILTERS };
    state.visibleSamples = SAMPLE_PAGE_SIZE;
    for (const [id, key] of Object.entries(SAMPLE_FILTERS)) {
      const el = $(id);
      if (el) el.value = DEFAULT_FILTERS[key];
    }
    renderSamples();
    $("sample-search")?.focus();
  },
};

const SAMPLE_FILTERS = {
  "sample-search": "search",
  "sample-model": "model",
  "sample-benchmark": "benchmark",
  "sample-outcome": "outcome",
};

function onFilterInput(event) {
  const target = event.target;
  if (target.id === "leaderboard-filter") {
    state.leaderboardSearch = target.value;
    setHtml($("leaderboard-rows"), leaderboardRows(filteredLeaderboard(), state.derived.benchmarkOptions));
    return;
  }
  const key = SAMPLE_FILTERS[target.id];
  if (key && state.filters[key] !== target.value) {
    state.filters[key] = target.value;
    state.visibleSamples = SAMPLE_PAGE_SIZE;
    renderSamples();
  }
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (button && ACTIONS[button.dataset.action]) {
    void ACTIONS[button.dataset.action]();
  }
});
document.addEventListener("input", onFilterInput);
document.addEventListener("change", onFilterInput);
document.addEventListener("toggle", handleLazyToggle, true);

$("session-import").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (file) {
    await importSession(file);
    event.target.value = "";
  }
});

renderHero();
renderSessionStatus();
void reloadAgentHarness();
void reloadReasoning();
void reloadSession();
