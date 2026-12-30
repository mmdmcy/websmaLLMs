// Number, time and label formatting shared by every panel.

const NUMBER_FORMATTER = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

export function toNumber(value) {
  return isFiniteNumber(value) ? value : 0;
}

export function toRecord(value) {
  return value && typeof value === "object" ? value : {};
}

export function percentNumber(value) {
  const number = toNumber(value);
  return number <= 1 ? number * 100 : number;
}

export function formatPercent(value) {
  return `${percentNumber(value).toFixed(1)}%`;
}

export function formatNullablePercent(value) {
  return isFiniteNumber(value) ? formatPercent(value) : "Unavailable";
}

export function formatDuration(value) {
  const seconds = toNumber(value);
  if (!seconds) {
    return "0.00s";
  }
  if (seconds < 1) {
    return `${(seconds * 1000).toFixed(0)}ms`;
  }
  if (seconds < 60) {
    return `${seconds.toFixed(2)}s`;
  }
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${(seconds % 60).toFixed(0)}s`;
}

export function formatMaybeDuration(value) {
  return !isFiniteNumber(value) ? "-" : formatDuration(value);
}

export function formatNumber(value) {
  return NUMBER_FORMATTER.format(toNumber(value));
}

export function formatMaybeNumber(value) {
  return isFiniteNumber(value) ? NUMBER_FORMATTER.format(value) : "-";
}

export function formatMemoryMb(value) {
  return isFiniteNumber(value) ? `${NUMBER_FORMATTER.format(value)} MB` : "Unavailable";
}

export function formatMemoryKb(value) {
  return isFiniteNumber(value) ? `${(value / 1024).toFixed(1)} MB` : "-";
}

export function formatDate(value) {
  if (typeof value !== "string" || !value) {
    return "-";
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

export function shortModelName(name) {
  return name.length <= 18 ? name : `${name.slice(0, 15)}...`;
}

export function structuredText(value) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }
  return typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

export function complianceState(value, options = {}) {
  const { sampleCount, status, errorCount } = options;
  if (status === "failed" || status === "error") {
    return "failed";
  }
  if (sampleCount !== undefined) {
    if (!isFiniteNumber(sampleCount) || sampleCount <= 0) {
      return isFiniteNumber(errorCount) && errorCount > 0 ? "failed" : "no-samples";
    }
  }
  if (!isFiniteNumber(value)) {
    return "unavailable";
  }
  if (value >= 0.75) {
    return "raw-heavy";
  }
  return value >= 0.05 ? "mixed" : "clean";
}

const COMPLIANCE_LABELS = {
  "raw-heavy": "Raw-heavy",
  mixed: "Mixed",
  clean: "Clean",
  failed: "Failed",
  "no-samples": "No samples",
  unavailable: "Unavailable",
};

export function complianceLabel(value, options) {
  return COMPLIANCE_LABELS[complianceState(value, options)];
}

export function complianceDetail(value, options) {
  const state = complianceState(value, options);
  if (state === "failed") return "failed";
  if (state === "no-samples") return "no samples";
  if (state === "unavailable") return "format unavailable";
  return state === "clean" ? "clean format" : `${formatPercent(value)} raw fallback`;
}

export function sampleFormatPath(sample) {
  if (sample.used_raw_fallback) {
    return "Raw fallback used";
  }
  return sample.raw_fallback_attempted ? "Fallback attempted" : "Normal response";
}

export function matrixClass(accuracy, hasSamples = true) {
  if (!hasSamples || !isFiniteNumber(accuracy)) {
    return "matrix-cell--empty";
  }
  const pct = accuracy <= 1 ? accuracy * 100 : accuracy;
  if (pct >= 70) {
    return "matrix-cell--strong";
  }
  return pct >= 40 ? "matrix-cell--mid" : "matrix-cell--weak";
}

export function matrixBand(accuracy, hasSamples = true) {
  if (!hasSamples || !isFiniteNumber(accuracy)) {
    return "n/a";
  }
  const pct = accuracy <= 1 ? accuracy * 100 : accuracy;
  if (pct >= 70) return "strong";
  return pct >= 40 ? "mid" : "weak";
}

export function statusClass(status) {
  if (status === "passed") {
    return "status-ok";
  }
  return status === "dry_run" ? "status-warn" : "status-bad";
}
