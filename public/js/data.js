// Loading and checking the three JSON feeds that smaLLMs exports into /data.

export const SESSION_PATH = "/data/latest-session.json";
export const AGENT_HARNESS_PATH = "/data/agent-harness/latest.json";
export const REASONING_EFFORT_PATH = "/data/reasoning-efforts/latest.json";

function isPlainObject(candidate) {
  return Boolean(candidate) && typeof candidate === "object" && !Array.isArray(candidate);
}

function requireObject(candidate, what) {
  if (!isPlainObject(candidate)) {
    throw new Error(`${what} is not a JSON object.`);
  }
  return candidate;
}

function requireString(obj, key, what) {
  if (typeof obj[key] !== "string" || !obj[key].trim()) {
    throw new Error(`${what} is missing a valid ${key}.`);
  }
}

export function parseSession(candidate) {
  const session = requireObject(candidate, "Session file");
  if (typeof session.schema_version !== "string" || !session.schema_version.trim()) {
    throw new Error("Session file is missing schema_version.");
  }
  if (!isPlainObject(session.run) || typeof session.run.run_id !== "string" || !session.run.run_id.trim()) {
    throw new Error("Session file is missing run.run_id.");
  }
  for (const key of ["evaluations", "leaderboard", "models", "benchmarks"]) {
    if (!Array.isArray(session[key])) {
      throw new Error(`Session file is missing ${key}.`);
    }
  }
  session.evaluations.forEach((evaluation, index) => {
    const label = `Session evaluations[${index}]`;
    requireObject(evaluation, label);
    requireString(evaluation, "benchmark_name", label);
    if (!isPlainObject(evaluation.model) || typeof evaluation.model.name !== "string" || !evaluation.model.name.trim()) {
      throw new Error(`${label} is missing model.name.`);
    }
    if (!Array.isArray(evaluation.samples)) {
      throw new Error(`${label} is missing samples array.`);
    }
    evaluation.samples.forEach((sample, sampleIndex) => {
      requireObject(sample, `${label}.samples[${sampleIndex}]`);
    });
    if (evaluation.metrics !== undefined && evaluation.metrics !== null && !isPlainObject(evaluation.metrics)) {
      throw new Error(`${label} has invalid metrics.`);
    }
  });
  session.leaderboard.forEach((row, index) => {
    const label = `Session leaderboard[${index}]`;
    requireObject(row, label);
    requireString(row, "model_name", label);
    if (row.benchmarks !== undefined && row.benchmarks !== null && !isPlainObject(row.benchmarks)) {
      throw new Error(`${label} has invalid benchmarks map.`);
    }
  });
  session.models.forEach((entry, index) => {
    const label = `Session models[${index}]`;
    requireObject(entry, label);
    if (!isPlainObject(entry.leaderboard) || typeof entry.leaderboard.model_name !== "string" || !entry.leaderboard.model_name.trim()) {
      throw new Error(`${label} is missing leaderboard.model_name.`);
    }
  });
  session.benchmarks.forEach((entry, index) => {
    requireObject(entry, `Session benchmarks[${index}]`);
  });
  return session;
}

function parseFeed(candidate, what, schema, listKeys) {
  const summary = requireObject(candidate, what);
  if (summary.schema_version !== schema) {
    throw new Error(`${what} has an unsupported schema_version.`);
  }
  if (typeof summary.run_id !== "string" || !summary.run_id.trim()) {
    throw new Error(`${what} is missing run_id.`);
  }
  for (const key of listKeys) {
    if (!Array.isArray(summary[key])) {
      throw new Error(`${what} is missing ${key}.`);
    }
  }
  return summary;
}

export function parseAgentHarness(candidate) {
  const summary = parseFeed(candidate, "Agent harness file", "agent_harness.web.v1", ["harnesses", "results"]);
  summary.harnesses.forEach((harness, index) => {
    const label = `Agent harness harnesses[${index}]`;
    requireObject(harness, label);
    requireString(harness, "key", label);
  });
  summary.results.forEach((row, index) => {
    const label = `Agent harness results[${index}]`;
    requireObject(row, label);
    requireString(row, "harness", label);
    requireString(row, "task", label);
    requireString(row, "status", label);
  });
  return summary;
}

export function parseReasoningEfforts(candidate) {
  const summary = parseFeed(candidate, "Reasoning-effort file", "reasoning_effort.web.v1", ["variants", "results"]);
  summary.variants.forEach((variant, index) => {
    const label = `Reasoning-effort variants[${index}]`;
    requireObject(variant, label);
    requireString(variant, "variant_id", label);
    requireString(variant, "model", label);
    requireString(variant, "reasoning_effort", label);
  });
  summary.results.forEach((row, index) => {
    const label = `Reasoning-effort results[${index}]`;
    requireObject(row, label);
    requireString(row, "variant_id", label);
    requireString(row, "task", label);
    requireString(row, "status", label);
  });
  return summary;
}

export async function fetchJson(path, parse, signal) {
  const response = await fetch(path, { cache: "no-cache", signal });
  if (!response.ok) {
    throw new Error(`Could not load ${path} (${response.status}).`);
  }
  return parse(await response.json());
}

export function errorMessage(error, fallback) {
  return error instanceof Error ? error.message : fallback;
}
