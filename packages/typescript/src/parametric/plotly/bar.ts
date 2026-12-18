/** Generic bar-series validation and extents, independent of chart presets. */
import { dataAxisTicks } from "./axis.js";

type RecordValue = Record<string, unknown>;
export const barModes = new Set(["group", "stack", "relative"]);
export const barOrientations = new Set(["v", "h"]);
export const barCategoryDimension = (trace: RecordValue) => trace.orientation === "h" ? "y" : "x";
export const barValueDimension = (trace: RecordValue) => trace.orientation === "h" ? "x" : "y";

export function applyBarSeries(trace: RecordValue, field: string, value: unknown, label: (value: string) => string): void {
  if (field === "values") trace[barValueDimension(trace)] = [...value as number[]];
  else if (field === "bin_edges") {
    const edges = value as number[];
    if (edges.length < 2 || edges.some((edge, index) => index > 0 && edge <= edges[index - 1]!)) {
      throw new TypeError("Histogram bin edges must be strictly increasing");
    }
    trace[barCategoryDimension(trace)] = edges.slice(1).map((edge, index) => edges[index]! / 2 + edge / 2);
    trace.width = edges.slice(1).map((edge, index) => edge - edges[index]!);
  }
  else if (field === "labels") trace[barCategoryDimension(trace)] = (value as (number | string)[]).map(item => typeof item === "string" ? label(item) : item);
  else if (field === "color") trace.marker = { ...trace.marker as object, color: Array.isArray(value) ? [...value] : value };
  else if (field === "name" && typeof value === "string" && value.trim()) trace.name = label(value);
  else throw new TypeError(`Unsupported bar series field: ${field}`);
}

export function validateBars(traces: RecordValue[]): void {
  for (const trace of traces.filter(item => item.type === "bar")) {
    const x = trace[barCategoryDimension(trace)], y = trace[barValueDimension(trace)], width = trace.width;
    if (trace.orientation !== undefined && !barOrientations.has(trace.orientation as string)) throw new TypeError("Invalid bar orientation");
    if (!Array.isArray(x) || !Array.isArray(y) || x.length !== y.length || !x.length || x.length > 10_000 ||
        !y.every(Number.isFinite) || new Set(x).size !== x.length ||
        !(x.every(Number.isFinite) || x.every(value => typeof value === "string" && value.trim()))) {
      throw new TypeError("Bar labels and values must have matching lengths and unique coordinates");
    }
    const marker = trace.marker as { color?: unknown } | undefined;
    if (Array.isArray(marker?.color) && marker.color.length !== y.length) {
      throw new TypeError("Per-bar colors must match the number of values");
    }
    if (width !== undefined && (!Array.isArray(width) || width.length !== y.length ||
        !width.every(value => Number.isFinite(value) && value > 0))) {
      throw new TypeError("Bar widths must be positive and match the number of values");
    }
  }
}

/** Swap the displayed axes after applying logical category/value bindings. */
export function applyBarOrientation(traces: RecordValue[], layout: RecordValue, orientation: string | undefined): void {
  if (orientation === undefined) return;
  const bars = traces.filter(trace => trace.type === "bar");
  const original = bars[0]?.orientation ?? "v";
  if (!bars.length || bars.some(trace => (trace.orientation ?? "v") !== original)) throw new TypeError("Bar orientations must agree");
  if (orientation === original) return;
  if (bars.some(trace => (trace.xaxis ?? "x") !== "x" || (trace.yaxis ?? "y") !== "y")) throw new TypeError("Orientation changes require primary axes");
  for (const trace of bars) {
    [trace.x, trace.y] = [trace.y, trace.x];
    trace.orientation = orientation;
  }
  [layout.xaxis, layout.yaxis] = [layout.yaxis, layout.xaxis];
}

/** Return true when this axis is handled by a bar chart. */
export function setBarTicks(axis: RecordValue, id: string, traces: RecordValue[], mode: unknown): boolean {
  const dimension = id[0]!;
  const bars = traces.filter(trace => trace.type === "bar" && (trace[`${dimension}axis`] ?? dimension) === id);
  if (!bars.length) return false;
  const categoryDimension = barCategoryDimension(bars[0]!);
  const valueDimension = barValueDimension(bars[0]!);
  if (bars.some(trace => barCategoryDimension(trace) !== categoryDimension)) throw new TypeError("Bar orientations must agree");
  const xs = bars.flatMap(trace => trace[categoryDimension] as (number | string)[]);
  const categorical = typeof xs[0] === "string";
  if (xs.some(value => (typeof value === "string") !== categorical)) throw new TypeError("Bar X coordinates must have one type");
  const descending = axis.autorange === "reversed" || (Array.isArray(axis.range) && axis.range[0] > axis.range[1]);
  if (dimension === categoryDimension && axis.type === "log") throw new RangeError("Bar category/position axes must be linear");
  if (dimension === categoryDimension && categorical) {
    const labels = [...new Set(xs)];
    const range = [-0.5, labels.length - 0.5];
    if (descending) range.reverse();
    Object.assign(axis, { type: "category", autorange: false, categoryorder: "array", categoryarray: labels,
      tickmode: "array", tickvals: labels, ticktext: labels, range });
    return true;
  }
  let values: number[] = [];
  if (dimension === categoryDimension) {
    const positions = [...new Set(xs as number[])].sort((a, b) => a - b);
    let step = 1;
    if (positions.length > 1) {
      step = Infinity;
      for (let index = 1; index < positions.length; index++) step = Math.min(step, positions[index]! - positions[index - 1]!);
    }
    for (const trace of bars) {
      const widths = trace.width as number[] | undefined;
      (trace[categoryDimension] as number[]).forEach((x, index) => {
        const half = (widths?.[index] ?? step) / 2;
        values.push(x - half, x + half);
      });
    }
    if (axis.type === "log") values = values.filter(value => value > 0);
    // Reset stale categorical ticks if the series now uses numeric positions.
    if (axis.type === "category") axis.type = "linear";
    delete axis.categoryarray;
    delete axis.categoryorder;
    delete axis.ticktext;
  } else {
    const positive = new Map<string | number, number>();
    const negative = new Map<string | number, number>();
    for (const trace of bars) {
      (trace[valueDimension] as number[]).forEach((value, index) => {
        values.push(value);
        const key = (trace[categoryDimension] as (number | string)[])[index]!;
        const totals = value >= 0 ? positive : negative;
        totals.set(key, (totals.get(key) ?? 0) + value);
      });
    }
    if (mode !== "group") values.push(...positive.values(), ...negative.values());
    if (axis.type !== "log") values.push(0);
  }
  let low = Infinity, high = -Infinity;
  for (const value of values) { low = Math.min(low, value); high = Math.max(high, value); }
  if (!Number.isFinite(low) || !Number.isFinite(high)) throw new RangeError("Bar extents must be finite");
  Object.assign(axis, dataAxisTicks(low, high, axis.type === "log", descending));
  return true;
}
