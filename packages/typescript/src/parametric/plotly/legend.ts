type Point = [number, number];
import { barCategoryDimension } from "./bar.js";

const corners = ["top-right", "top-left", "bottom-right", "bottom-left"] as const;
export const legendPositions = new Set<string>(["auto", ...corners]);

function displayCoordinates(groups: number[][], logarithmic: boolean, descending: boolean): number[][] {
  const values = logarithmic ? groups.map(group => group.map(Math.log10)) : groups;
  let low = Infinity;
  let high = -Infinity;
  for (const group of values) {
    for (const value of group) {
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }
  const scale = Math.max(Math.abs(low), Math.abs(high), 1);
  low /= scale;
  const span = high / scale - low;
  return values.map(group => group.map(value => {
    const position = span ? 0.05 + 0.90 * ((value / scale - low) / span) : 0.5;
    return descending ? 1 - position : position;
  }));
}

// Measure the length of a visible segment inside an estimated legend rectangle.
function lengthInBox(start: Point, end: Point, lower: Point, upper: Point): number {
  let enter = 0;
  let leave = 1;
  for (const axis of [0, 1] as const) {
    const delta = end[axis] - start[axis];
    if (delta === 0) {
      if (start[axis] < lower[axis] || start[axis] > upper[axis]) return 0;
      continue;
    }
    const a = (lower[axis] - start[axis]) / delta;
    const b = (upper[axis] - start[axis]) / delta;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
    if (enter >= leave) return 0;
  }
  return (leave - enter) * Math.hypot(end[0] - start[0], end[1] - start[1]);
}

function automaticCorner(traces: Record<string, unknown>[], layout: Record<string, unknown>): string {
  const barLabels = [...new Set(traces.filter(trace => trace.type === "bar").flatMap(trace => {
    const labels = trace[barCategoryDimension(trace)];
    return Array.isArray(labels) ? labels : [];
  }))];
  const categoryPositions = new Map(barLabels.map((label, index) => [label, index + 1]));
  const series = traces.flatMap(trace => {
    if (trace.visible === false || trace.visible === "legendonly" ||
        (trace.xaxis ?? "x") !== "x" || (trace.yaxis ?? "y") !== "y") return [];
    let { x, y } = trace;
    if (trace.type === "bar") {
      const dimension = barCategoryDimension(trace);
      const labels = trace[dimension];
      if (Array.isArray(labels) && labels.every(value => typeof value === "string")) {
        const positions = labels.map(value => categoryPositions.get(value)!);
        if (dimension === "x") x = positions;
        else y = positions;
      }
    }
    if (!Array.isArray(x) || !Array.isArray(y) || !x.length || x.length !== y.length ||
        !x.every(Number.isFinite) || !y.every(Number.isFinite)) return [];
    const name = typeof trace.name === "string" ? trace.name.replace(/&(amp|lt|gt|quot|#x27);/g, "_") : "";
    return [{ x: x as number[], y: y as number[], labelLength: [...name].length }];
  });
  if (!series.length) return corners[0];
  const axis = (name: string) => layout[name] as { type?: string; autorange?: string; range?: [number, number] } | undefined;
  const xAxis = axis("xaxis");
  const yAxis = axis("yaxis");
  const descending = (spec: ReturnType<typeof axis>) => spec?.autorange === "reversed" ||
    (spec?.range !== undefined && spec.range[0] > spec.range[1]);
  const xs = displayCoordinates(series.map(item => item.x), xAxis?.type === "log", descending(xAxis));
  const ys = displayCoordinates(series.map(item => item.y), yAxis?.type === "log", descending(yAxis));
  const curves = xs.map((x, group) => x.map((value, index): Point => [value, ys[group]![index]!]));
  const width = Math.min(0.54, Math.max(0.22, 0.10 + 0.008 * Math.max(...series.map(item => item.labelLength))));
  const height = Math.min(0.94, Math.max(0.12, 0.04 + 0.055 * series.length));
  let best: string = corners[0];
  let bestOverlap = Infinity;
  for (const corner of corners) {
    const x = corner.endsWith("left") ? 0.02 : 0.98 - width;
    const y = corner.startsWith("bottom") ? 0.02 : 0.98 - height;
    const lower: Point = [x, y];
    const upper: Point = [x + width, y + height];
    let overlap = 0;
    for (const points of curves) {
      for (let index = 1; index < points.length; index++) {
        overlap += lengthInBox(points[index - 1]!, points[index]!, lower, upper);
      }
    }
    if (overlap < bestOverlap) {
      best = corner;
      bestOverlap = overlap;
    }
  }
  return best;
}

export function legendPlacement(position: string, traces: Record<string, unknown>[], layout: Record<string, unknown>) {
  const [vertical, horizontal] = (position === "auto" ? automaticCorner(traces, layout) : position).split("-");
  return {
    x: horizontal === "left" ? 0.02 : 0.98,
    y: vertical === "bottom" ? 0.02 : 0.98,
    xanchor: horizontal,
    yanchor: vertical,
  };
}
