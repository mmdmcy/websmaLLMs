// Panels for the main benchmark session: summary, charts, leaderboard, matrix, environment, archive.
import { html } from "./html.js";
import { icon } from "./icons.js";
import { accuracyLatencyChart, throughputChart } from "./charts.js";
import {
  complianceDetail,
  formatDate,
  formatDuration,
  formatMaybeDuration,
  formatMemoryMb,
  formatNullablePercent,
  formatNumber,
  formatPercent,
  isFiniteNumber,
  matrixBand,
  matrixClass,
  percentNumber,
  shortModelName,
  toNumber,
  toRecord,
} from "./format.js";
import { compliancePill, jsonBlock, lazyDetails, metadataItem, panelHeading, statCard, summaryText } from "./parts.js";

export function overviewPanel(session, sourceLabel) {
  const totals = session.summary?.totals ?? {};
  const manifest = session.run.manifest ?? {};
  const perBenchmark = toNumber(manifest.samples_per_benchmark ?? 0);
  const requestedBenchmarks = Array.isArray(manifest.requested_benchmarks) ? manifest.requested_benchmarks.length : 0;
  const selectedModels = Array.isArray(manifest.models) ? manifest.models.length : 0;
  const totalSamples = toNumber(totals.samples);
  const failedEvaluations = toNumber(totals.failed_evaluations);
  const measuredComplianceRows = session.leaderboard.filter(
    (row) => toNumber(row.total_samples) > 0 && isFiniteNumber(row.raw_fallback_rate),
  );
  const highFallback = measuredComplianceRows.filter((row) => row.raw_fallback_rate >= 0.25).length;

  let fallbackNote;
  if (totalSamples === 0) {
    fallbackNote = failedEvaluations > 0
      ? `${formatNumber(failedEvaluations)} evaluation${failedEvaluations === 1 ? "" : "s"} failed with no samples recorded, so accuracy and format-compliance ratings are unavailable.`
      : "No samples were recorded in this session, so accuracy and format-compliance ratings are unavailable.";
  } else if (measuredComplianceRows.length === 0) {
    fallbackNote = "Raw fallback compliance data was not recorded in this export.";
  } else if (highFallback > 0) {
    fallbackNote = `${formatNumber(highFallback)} model${highFallback === 1 ? "" : "s"} relied on raw fallback for at least 25% of samples, so those rows are partly measuring answer-format compliance as well as capability.`;
  } else {
    fallbackNote = "Every model with recorded samples stayed in the requested answer format without needing heavy raw fallback parsing.";
  }

  return html`<section class="section-grid" id="session-overview">
    <div class="panel">
      ${panelHeading("activity", "Run summary")}
      <div class="stats-grid">
        ${statCard("layers3", "Models", formatNumber(totals.models))}
        ${statCard("database", "Benchmarks", formatNumber(totals.benchmarks))}
        ${statCard("gauge", "Evaluations", formatNumber(totals.evaluations))}
        ${statCard("zap", "Samples", formatNumber(totals.samples))}
        ${statCard("activity", "Accuracy", totalSamples > 0 ? formatNullablePercent(totals.accuracy) : "No samples")}
        ${statCard("activity", "Success rate", totalSamples > 0 ? formatNullablePercent(totals.success_rate) : "No samples")}
        ${statCard("activity", "Response rate", totalSamples > 0 ? formatNullablePercent(totals.response_rate) : "No samples")}
        ${statCard("alertTriangle", "Raw fallback", totalSamples > 0 ? formatNullablePercent(totals.raw_fallback_rate) : "Unavailable")}
        ${statCard("clock3", "Duration", formatDuration(totals.total_duration_sec))}
        ${statCard("fileJson", "Tokens", formatNumber(totals.total_tokens))}
        ${statCard("cpu", "Failures", formatNumber(totals.failed_evaluations))}
        ${statCard("layers3", "Per benchmark", formatNumber(perBenchmark))}
      </div>
      <p class="panel-copy">${perBenchmark > 0 ? `${formatNumber(perBenchmark)} samples per benchmark. ` : ""}${fallbackNote}</p>
    </div>
    <div class="panel">
      ${panelHeading("terminal", "Session metadata")}
      <dl class="meta-list">
        ${metadataItem("Run ID", session.run.run_id)}
        ${metadataItem("Created at", formatDate(manifest.created_at))}
        ${metadataItem("Exported at", formatDate(session.exported_at))}
        ${metadataItem("Source file", sourceLabel)}
        ${metadataItem("Payload profile", String(session.source?.payload_profile ?? "-"))}
        ${metadataItem("Selected models", String(selectedModels))}
        ${metadataItem("Requested benchmarks", String(requestedBenchmarks))}
        ${metadataItem("Samples per benchmark", String(perBenchmark || 0))}
        ${metadataItem("Sample payload", String(session.source?.sample_payload_mode ?? "-"))}
        ${metadataItem("Temperature", String(manifest.temperature ?? 0))}
      </dl>
    </div>
  </section>`;
}

export function performancePanel(models) {
  const measured = models
    .map((model) => {
      const row = model.leaderboard;
      const hasSamples = toNumber(row.total_samples) > 0;
      const rates = Object.values(row.benchmarks ?? {})
        .filter((cell) => toNumber(cell?.sample_count) > 0)
        .map((cell) => toNumber(cell.avg_tokens_per_second))
        .filter((value) => value > 0);
      return {
        model: shortModelName(row.model_name),
        fullModel: row.model_name,
        hasSamples,
        accuracy: hasSamples && isFiniteNumber(row.overall_accuracy) ? percentNumber(row.overall_accuracy) : null,
        latency: hasSamples && isFiniteNumber(row.avg_latency_sec) ? row.avg_latency_sec : null,
        tokens: toNumber(row.total_tokens),
        throughput: rates.length > 0 ? rates.reduce((sum, value) => sum + value, 0) / rates.length : null,
      };
    });
  const scatterPoints = measured.filter((point) => point.hasSamples && point.accuracy !== null && point.latency !== null);
  const byThroughput = measured
    .filter((point) => point.throughput !== null)
    .sort((left, right) => right.throughput - left.throughput);

  return html`<section class="section-grid" id="performance">
    <div class="panel chart-panel">
      ${panelHeading("gauge", "Accuracy vs latency")}
      <div class="chart-wrap">${accuracyLatencyChart(scatterPoints)}</div>
    </div>
    <div class="panel chart-panel">
      ${panelHeading("zap", "Average throughput")}
      <div class="chart-wrap">${throughputChart(byThroughput)}</div>
    </div>
  </section>`;
}

export function leaderboardRows(rows, benchmarkNames) {
  if (!rows.length) {
    const colSpan = 9 + benchmarkNames.length;
    return html`<tr><td colspan="${colSpan}"><div class="empty-state"><span>No models match your filter.</span><button class="terminal-button" data-action="clear-leaderboard-filter" type="button">Clear filter</button></div></td></tr>`;
  }
  return rows.map((row) => {
    const sampleCount = toNumber(row.total_samples);
    const hasSamples = sampleCount > 0;
    const errorCount = toNumber(row.error_count);
    const complianceOpts = { sampleCount, errorCount };
    const fallbackSub = hasSamples && isFiniteNumber(row.raw_fallback_rate)
      ? `${formatPercent(row.raw_fallback_rate)} raw fallback`
      : complianceDetail(row.raw_fallback_rate, complianceOpts);
    return html`<tr>
    <td>${row.rank ?? "-"}</td>
    <td>
      <div class="table-main">${row.model_name}</div>
      <div class="table-sub">${row.parameters ?? "unknown"} · ${row.quantization ?? "unknown"}</div>
    </td>
    <td>${row.provider ?? "-"}</td>
    <td>${hasSamples ? formatNullablePercent(row.overall_accuracy) : "No samples"}</td>
    <td>${compliancePill(row.raw_fallback_rate, complianceOpts)}<div class="table-sub">${fallbackSub}</div></td>
    <td>${hasSamples ? formatMaybeDuration(row.avg_latency_sec) : "-"}</td>
    <td>${formatNumber(row.total_samples)}</td>
    <td>${formatNumber(row.error_count)}</td>
    <td>${formatNumber(row.total_tokens)}</td>
    ${benchmarkNames.map((name) => {
      const cell = row.benchmarks?.[name];
      const cellSamples = toNumber(cell?.sample_count);
      return html`<td><div class="table-main">${cellSamples > 0 ? formatNullablePercent(cell?.accuracy) : "No samples"}</div><div class="table-sub">${cellSamples > 0 ? formatMaybeDuration(cell?.avg_latency_sec) : "-"}</div></td>`;
    })}
  </tr>`;
  });
}

export function leaderboardPanel(rows, benchmarkNames, filterValue) {
  const headers = ["Rank", "Model", "Provider", "Accuracy", "Format", "Latency", "Samples", "Errors", "Tokens", ...benchmarkNames];
  return html`<section class="panel" id="leaderboard">
    <div class="panel-heading panel-heading--space">
      <div class="panel-heading__title">${icon("layers3")}<h2>Leaderboard</h2></div>
      <label class="search-input" for="leaderboard-filter">${icon("search", 14)}<span class="sr-only">Filter leaderboard models</span><input id="leaderboard-filter" aria-label="Filter leaderboard models" placeholder="Filter models" type="search" value="${filterValue}"></label>
    </div>
    <p class="panel-copy">
      Accuracy is paired with answer-format compliance. Clean rows answered in the requested format; raw-heavy rows needed
      fallback parsing on most samples. Runs with zero samples or missing telemetry are marked explicitly.
    </p>
    <div class="table-wrap">
      <table class="terminal-table">
        <thead><tr>${headers.map((header) => html`<th>${header}</th>`)}</tr></thead>
        <tbody id="leaderboard-rows">${leaderboardRows(rows, benchmarkNames)}</tbody>
      </table>
    </div>
  </section>`;
}

export function benchmarkMatrix(rows, benchmarkNames) {
  return html`<section class="panel" id="matrix">
    ${panelHeading("database", "Benchmark coverage matrix")}
    <p class="panel-copy">Cells include performance bands (strong &ge;70%, mid 40–69%, weak &lt;40%, n/a for unmeasured) so distinctions stay readable in greyscale.</p>
    <div class="table-wrap">
      <table class="terminal-table terminal-table--matrix">
        <thead><tr><th>Model</th>${benchmarkNames.map((name) => html`<th>${name}</th>`)}</tr></thead>
        <tbody>${rows.map((row) => html`<tr>
          <td>
            <div class="table-main">${row.model_name}</div>
            <div class="table-sub">${row.family ?? "unknown"} · ${row.parameters ?? "unknown"}</div>
          </td>
          ${benchmarkNames.map((name) => {
            const cell = row.benchmarks?.[name];
            const cellSamples = toNumber(cell?.sample_count);
            const hasSamples = cellSamples > 0;
            const errorCount = toNumber(cell?.error_count);
            const complianceOpts = { sampleCount: cellSamples, errorCount };
            const band = matrixBand(cell?.accuracy, hasSamples);
            const meta = hasSamples
              ? [`${formatNumber(cellSamples)} samples`, formatMaybeDuration(cell?.avg_latency_sec)]
              : [errorCount > 0 ? `${formatNumber(errorCount)} errors` : "no samples"];
            return html`<td><div class="matrix-cell ${matrixClass(cell?.accuracy, hasSamples)}">
              <div class="matrix-cell__head"><strong>${hasSamples ? formatNullablePercent(cell?.accuracy) : "No samples"}</strong><span class="matrix-band">${band}</span></div>
              <span>${meta.join(" / ")}</span>
              <span>${complianceDetail(cell?.raw_fallback_rate, complianceOpts)}</span>
            </div></td>`;
          })}
        </tr>`)}</tbody>
      </table>
    </div>
  </section>`;
}

export function environmentPanel(session) {
  const manifest = session.run.manifest ?? {};
  const system = toRecord(manifest.system);
  const repository = toRecord(manifest.repository);
  const listOrDash = (value) => (Array.isArray(value) ? value.join(", ") : "-");

  return html`<section class="section-grid" id="environment">
    <div class="panel">
      ${panelHeading("cpu", "Runtime environment")}
      <dl class="meta-list">
        ${metadataItem("Payload profile", String(session.source?.payload_profile ?? "-"))}
        ${metadataItem("Sample payload", String(session.source?.sample_payload_mode ?? "-"))}
        ${metadataItem("Platform", String(system.platform ?? "-"))}
        ${metadataItem("Release", String(system.platform_release ?? "-"))}
        ${metadataItem("Architecture", String(system.architecture ?? "-"))}
        ${metadataItem("Python", String(system.python_version ?? "-"))}
        ${metadataItem("Ollama", String(system.ollama_version ?? "-"))}
        ${metadataItem("CPU threads", system.cpu_count_logical ?? "Unavailable")}
        ${metadataItem("Memory", formatMemoryMb(system.memory_total_mb))}
      </dl>
    </div>
    <div class="panel">
      ${panelHeading("hardDrive", "Reproducibility")}
      <dl class="meta-list">
        ${metadataItem("Git SHA", String(repository.git_sha ?? "-"))}
        ${metadataItem("Git branch", String(repository.git_branch ?? "-"))}
        ${metadataItem("Dirty tree", String(repository.git_dirty ?? "-"))}
        ${metadataItem("Config path", String(manifest.config_path ?? "-"))}
        ${metadataItem("Models", listOrDash(manifest.models))}
        ${metadataItem("Benchmarks", listOrDash(manifest.benchmarks))}
        ${metadataItem("Artifacts dir", session.source?.artifacts_dir ?? "-")}
        ${metadataItem("Website sync dir", session.source?.sync_dir ?? "-")}
      </dl>
    </div>
  </section>`;
}

export function dataArchivePanel(session) {
  const entry = (title, subtitle, value) => lazyDetails("session", summaryText(title, subtitle), () => jsonBlock(value));
  return html`<section class="panel">
    ${panelHeading("fileJson", "Raw data archive")}
    <div class="details-list">
      ${entry("Run manifest", "Exact benchmark selection, system metadata, repository metadata, and runtime config path.", session.run.manifest)}
      ${entry("Benchmark catalog slice", "Selected benchmark metadata mirrored from the run manifest.", session.catalog ?? {})}
      ${entry("Session source metadata", "Artifact root, export directory, and website sync directory.", session.source ?? {})}
      ${entry("Full session JSON", "The exact synced payload the website is rendering right now.", session)}
    </div>
  </section>`;
}
