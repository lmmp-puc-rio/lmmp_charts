import type {
  PlotlyFigurePayload, PlotlyNativeParametricDocument, PlotlyParameterSpec,
  PlotlyParameterValues, PlotlyPoints,
} from "../../types/plotly.js";
import { evaluateExpression, references } from "../expressions/evaluator.js";
import { dataAxisTicks, gridColor } from "./axis.js";
import { legendPlacement, legendPositions } from "./legend.js";
import { applyBarSeries, applyBarOrientation, barCategoryDimension, barValueDimension, barModes, barOrientations, setBarTicks, validateBars } from "./bar.js";

type RecordValue = Record<string, unknown>;

const lineDashes = new Set(["solid", "dot", "dash", "longdash", "dashdot", "longdashdot"]);
const scales = new Set(["linear", "log"]);
const directions = new Set(["ascending", "descending"]);
const maxParameters = 256;
const maxPoints = 10_000;
const fieldTypes = new Map<string, PlotlyParameterSpec["type"]>([
  ["series.points", "points"], ["series.name", "string"], ["series.color", "color"],
  ["series.dash", "enum"], ["axis.title", "string"], ["axis.scale", "enum"], ["axis.direction", "enum"],
  ["series.values", "numbers"], ["series.labels", "labels"],
  ["series.bin_edges", "numbers"], ["shape.x", "coordinate"],
  ["shape.visible", "boolean"], ["shape.name", "string"], ["shape.color", "color"], ["shape.dash", "enum"],
  ["bars.mode", "enum"], ["bars.gap", "number"], ["bars.group_gap", "number"],
  ["bars.orientation", "enum"],
  ["legend.position", "enum"],
  ["axis.show_grid", "boolean"], ["axis.grid_color", "color"], ["axis.grid_opacity", "number"],
]);
const fieldChoices = new Map([
  ["series.dash", lineDashes], ["axis.scale", scales], ["axis.direction", directions], ["legend.position", legendPositions],
  ["bars.mode", barModes],
  ["bars.orientation", barOrientations], ["shape.dash", lineDashes],
]);
const targetIds = new Map([
  ["series", /^[A-Za-z][A-Za-z0-9_-]{0,47}$/], ["axis", /^[xy](?:[2-9]|[1-9]\d+)?$/], ["legend", /^legend$/],
  ["bars", /^bars$/],
  ["shape", /^[A-Za-z][A-Za-z0-9_-]{0,47}$/],
]);

function record(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validBounds(bounds: unknown): boolean {
  return bounds === undefined || (record(bounds) && Object.entries(bounds).every(([axis, limits]) =>
    (axis === "x" || axis === "y") && Array.isArray(limits) && limits.length === 2 &&
    Number.isFinite(limits[0]) && Number.isFinite(limits[1]) && limits[0] < limits[1],
  ));
}

function validPoints(value: unknown, bounds?: Extract<PlotlyParameterSpec, { type: "points" }>["bounds"]): value is PlotlyPoints {
  if (!Array.isArray(value) || value.length === 0 || value.length > maxPoints) return false;
  for (const point of value) {
    if (!Array.isArray(point) || point.length !== 2 ||
        !Number.isFinite(point[0]) || !Number.isFinite(point[1])) return false;
    if (bounds?.x && (point[0] < bounds.x[0] || point[0] > bounds.x[1])) return false;
    if (bounds?.y && (point[1] < bounds.y[0] || point[1] > bounds.y[1])) return false;
  }
  return true;
}

function validValue(spec: PlotlyParameterSpec, value: unknown): boolean {
  if (spec.type === "coordinate") return typeof value === "number" && Number.isFinite(value);
  if (spec.type === "numbers") return Array.isArray(value) && value.length > 0 && value.length <= maxPoints + 1 &&
    value.every(item => Number.isFinite(item) && (spec.min === undefined || item >= spec.min) && (spec.max === undefined || item <= spec.max));
  if (spec.type === "labels") return Array.isArray(value) && value.length > 0 && value.length <= maxPoints &&
    Array.isArray(spec.value) && new Set(value).size === value.length &&
    (typeof spec.value[0] === "number" ? value.every(item => Number.isFinite(item) &&
      (spec.min === undefined || item >= spec.min) && (spec.max === undefined || item <= spec.max)) :
      value.every(item => typeof item === "string" && item.trim() && item.length <= 200));
  if (spec.type === "colors") return typeof value === "string" ? /^#[0-9a-f]{6}$/i.test(value) :
    Array.isArray(value) && value.length > 0 && value.length <= maxPoints &&
      value.every(item => typeof item === "string" && /^#[0-9a-f]{6}$/i.test(item));
  if (spec.type === "points") return validPoints(value, spec.bounds);
  if (spec.type === "boolean") return typeof value === "boolean";
  if (spec.type === "number") return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
  if (typeof value !== "string" || value.length > 400 || [...value].length > 200) return false;
  if (spec.type === "enum") return spec.options.includes(value);
  if (spec.type === "color") return /^#[0-9a-f]{6}$/i.test(value);
  if (spec.format === "label-token") {
    return value === value.trim() && [...value].length <= 32 && /^[\p{L}\p{N}]+(?:[ -][\p{L}\p{N}]+)*$/u.test(value);
  }
  return true;
}

export function validateNativeDocument(input: RecordValue): PlotlyNativeParametricDocument {
  if (input.format !== "lmmp-parametric-plotly" || input.version !== "1.0.0" ||
      Object.keys(input).some(key => !["format", "version", "parameters", "bindings", "dataAxes"].includes(key)) ||
      !record(input.parameters) || !Array.isArray(input.bindings)) {
    throw new TypeError("Invalid native Plotly document");
  }
  if (input.dataAxes !== undefined && (!Array.isArray(input.dataAxes) || input.dataAxes.length > 32 ||
      ![...input.dataAxes].every(id => typeof id === "string" && targetIds.get("axis")!.test(id)) ||
      new Set(input.dataAxes).size !== input.dataAxes.length)) throw new TypeError("Invalid Plotly data axes");
  const entries = Object.entries(input.parameters);
  if (!entries.length || entries.length > maxParameters || input.bindings.length > maxParameters) {
    throw new RangeError("Too many or too few Plotly parameters or bindings");
  }
  const parameters = new Map<string, PlotlyParameterSpec>();
  for (const [key, spec] of entries) {
    if (!/^[A-Za-z][A-Za-z0-9_.-]{0,127}$/.test(key) || !record(spec) ||
        !["points", "string", "color", "enum", "boolean", "number", "numbers", "labels", "colors", "coordinate"].includes(spec.type as string)) {
      throw new TypeError(`Invalid Plotly parameter: ${key}`);
    }
    if (spec.type === "enum" && (!Array.isArray(spec.options) || spec.options.length > 16 ||
        ![...spec.options].every(option => typeof option === "string" && option.length <= 32))) {
      throw new TypeError(`Invalid Plotly choices: ${key}`);
    }
    if (spec.type === "points" && !validBounds(spec.bounds)) throw new TypeError(`Invalid Plotly point bounds: ${key}`);
    if ((spec.type === "numbers" || spec.type === "labels") &&
        ((spec.min !== undefined && !Number.isFinite(spec.min)) || (spec.max !== undefined && !Number.isFinite(spec.max)) ||
        (typeof spec.min === "number" && typeof spec.max === "number" && spec.min > spec.max))) {
      throw new TypeError(`Invalid Plotly array minimum: ${key}`);
    }
    if (spec.type === "string" && spec.format !== undefined && spec.format !== "label-token") {
      throw new TypeError(`Invalid Plotly text format: ${key}`);
    }
    const definition = spec as PlotlyParameterSpec;
    if (!validValue(definition, spec.value)) throw new TypeError(`Invalid Plotly value: ${key}`);
    parameters.set(key, definition);
  }

  const targets = new Set<string>();
  const boundParameters = new Set<string>();
  for (const binding of input.bindings) {
    if (!record(binding) || typeof binding.parameter !== "string" || !record(binding.target)) {
      throw new TypeError("Malformed Plotly binding");
    }
    const { kind, id, field, range } = binding.target;
    const spec = parameters.get(binding.parameter);
    if (!spec || typeof kind !== "string" || typeof id !== "string" || typeof field !== "string") {
      throw new TypeError("Malformed Plotly binding target");
    }
    const validId = targetIds.get(kind)?.test(id);
    const fieldKey = `${kind}.${field}`;
    const choices = fieldChoices.get(fieldKey);
    const visibleExpression = fieldKey === "shape.visible" && binding.expression !== undefined;
    const validOptions = spec.type !== "enum" || visibleExpression || (choices && spec.options.every(option => choices.has(option)));
    const validRange = range === undefined || (kind === "axis" && field === "direction" && range === "data");
    const target = `${kind}:${id}:${field}`;
    const validType = spec.type === fieldTypes.get(fieldKey) || (fieldKey === "series.color" && spec.type === "colors") || (visibleExpression && spec.type === "enum");
    if (!validId || !validType || !validOptions || !validRange || targets.has(target)) {
      throw new TypeError(`Invalid or duplicate Plotly target: ${target}`);
    }
    if (binding.expression !== undefined && (!["axis.title", "shape.visible"].includes(fieldKey) ||
        [...references(binding.expression)].some(name => name !== binding.parameter))) {
      throw new TypeError("Plotly expressions may only reference their bound parameter and supported targets");
    }
    targets.add(target);
    boundParameters.add(binding.parameter);
  }
  if (boundParameters.size !== entries.length) throw new TypeError("Unbound Plotly parameter");
  return input as unknown as PlotlyNativeParametricDocument;
}

export function escapePlotlyText(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#x27;",
  };
  return value.replace(/[&<>"']/g, character => entities[character]!);
}

function formatPlotlyLabel(value: string): string {
  // Plotly hands delimited labels to MathJax. Keep alignment and primes as TeX.
  if (value.length > 2 && value.startsWith("$") && value.endsWith("$")) {
    return value.replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  }
  return escapePlotlyText(value);
}

function applySeries(trace: RecordValue, field: string, value: string | PlotlyPoints): void {
  if (typeof value !== "string") {
    trace.x = value.map(point => point[0]);
    trace.y = value.map(point => point[1]);
  } else if (field === "name") {
    if (!value.trim()) throw new TypeError("Series name must not be empty");
    trace.name = formatPlotlyLabel(value);
  } else {
    trace.line = { ...(record(trace.line) ? trace.line : {}), [field]: value };
  }
}

function applyAxis(axis: RecordValue, field: string, value: string | boolean): void {
  if (field === "title") {
    axis.title = { ...(record(axis.title) ? axis.title : {}), text: formatPlotlyLabel(value as string) };
  } else if (field === "scale") {
    axis.type = value;
  } else if (field === "show_grid") {
    axis.showgrid = value;
    axis.minor = { ...(record(axis.minor) ? axis.minor : {}), showgrid: value };
  } else {
    axis.autorange = value === "descending" ? "reversed" : true;
    delete axis.range;
  }
}

function setDataTicks(axis: RecordValue, id: string, traces: RecordValue[], mode?: unknown): void {
  if (setBarTicks(axis, id, traces, mode)) return;
  const dimension = id[0]!;
  let low = Infinity;
  let high = -Infinity;
  for (const trace of traces) {
    if ((trace[`${dimension}axis`] ?? dimension) !== id) continue;
    const values = trace[dimension];
    if (!Array.isArray(values)) continue;
    for (const value of values) {
      if (!Number.isFinite(value)) continue;
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }
  const descending = axis.autorange === "reversed" ||
    (Array.isArray(axis.range) && axis.range[0] > axis.range[1]);
  if (low <= high) Object.assign(axis, dataAxisTicks(low, high, axis.type === "log", descending));
}

function validateLogAxes(layout: RecordValue, traces: RecordValue[]): void {
  for (const trace of traces) {
    for (const dimension of ["x", "y"] as const) {
      const id = trace[`${dimension}axis`] ?? dimension;
      if (typeof id !== "string" || !id.startsWith(dimension)) continue;
      const axis = layout[`${dimension}axis${id.slice(1)}`];
      const coordinates = trace[dimension];
      if (record(axis) && axis.type === "log" && coordinates !== undefined &&
          (!Array.isArray(coordinates) || ![...coordinates].every(value => Number.isFinite(value) && value > 0))) {
        throw new RangeError(`Logarithmic axis ${id} requires positive coordinates`);
      }
    }
  }
}

export function applyNativeParameters<TTrace extends object, TLayout extends object, TConfig extends object>(
  payload: PlotlyFigurePayload<TTrace, TLayout, TConfig>,
  document: PlotlyNativeParametricDocument,
  overrides: PlotlyParameterValues,
): PlotlyFigurePayload<TTrace, TLayout, TConfig> {
  for (const name of Object.keys(overrides)) {
    if (!Object.hasOwn(document.parameters, name)) throw new RangeError(`Unknown Plotly parameter: ${name}`);
  }
  const data = payload.data.map(trace => ({ ...trace }));
  const traces = data as RecordValue[];
  const layout = { ...payload.layout };
  const layoutRecord = layout as RecordValue;
  const byId = new Map<string, RecordValue>();
  const dataAxes = new Map<string, string>();
  const gridStyles = new Map<string, { color?: string; opacity?: number }>();
  let legendPosition: string | undefined;
  let orientation: string | undefined;
  for (const trace of traces) {
    if (typeof trace.uid !== "string") continue;
    if (byId.has(trace.uid)) throw new TypeError(`Duplicate Plotly trace ID: ${trace.uid}`);
    byId.set(trace.uid, trace);
  }
  for (const { parameter, target, expression } of document.bindings) {
    const spec = document.parameters[parameter]!;
    const value = Object.hasOwn(overrides, parameter) ? overrides[parameter] : spec.value;
    if (!validValue(spec, value)) throw new RangeError(`Invalid Plotly parameter: ${parameter}`);
    if (target.kind === "series") {
      const trace = byId.get(target.id);
      if (!trace || !["scatter", "scattergl", "bar"].includes(trace.type as string)) {
        throw new TypeError(`Unknown Plotly series: ${target.id}`);
      }
      if (trace.type === "bar") applyBarSeries(trace, target.field, value, formatPlotlyLabel);
      else {
        if (!["points", "name", "color", "dash"].includes(target.field) || spec.type === "colors") {
          throw new TypeError("Bar parameters cannot target a line series");
        }
        applySeries(trace, target.field, value as string | PlotlyPoints);
      }
    } else if (target.kind === "bars") {
      if (target.field === "orientation") orientation = value as string;
      else {
        const fields = { mode: "barmode", gap: "bargap", group_gap: "bargroupgap" };
        layoutRecord[fields[target.field]] = value;
      }
    } else if (target.kind === "shape") {
      const shapes = layoutRecord.shapes;
      if (!Array.isArray(shapes)) throw new TypeError(`Unknown Plotly marker: ${target.id}`);
      const matches = shapes.filter(shape => record(shape) && (shape.templateitemname ?? shape.name) === target.id);
      if (matches.length !== 1 || matches[0].type !== "line" || matches[0].xref !== "x" || matches[0].yref !== "paper") {
        throw new TypeError(`Unsupported Plotly vertical marker: ${target.id}`);
      }
      const updatedShape = { ...matches[0] };
      if (target.field === "x") Object.assign(updatedShape, { x0: value, x1: value });
      else if (target.field === "visible") {
        const visible = expression === undefined ? value : evaluateExpression(expression, { [parameter]: value as string });
        if (typeof visible !== "boolean") throw new TypeError("Shape visibility expressions must return a boolean");
        updatedShape.visible = visible;
      } else if (target.field === "name") {
        if (typeof value !== "string" || !value.trim()) throw new TypeError("Legend name must not be empty");
        updatedShape.name = formatPlotlyLabel(value);
      } else updatedShape.line = { ...updatedShape.line as object, [target.field]: value };
      layoutRecord.shapes = shapes.map(shape => shape === matches[0] ? updatedShape : shape);
    } else if (target.kind === "axis") {
      const dimension = target.id[0];
      const key = `${dimension}axis${target.id.slice(1)}`;
      const axis = layoutRecord[key];
      if (!record(axis)) throw new TypeError(`Unknown Plotly axis: ${target.id}`);
      const updatedAxis = { ...axis };
      if (target.field === "grid_color" || target.field === "grid_opacity") {
        const style = gridStyles.get(key) ?? {};
        if (target.field === "grid_color") style.color = value as string;
        else style.opacity = value as number;
        gridStyles.set(key, style);
      } else {
        const next = expression === undefined ? value : evaluateExpression(expression, { [parameter]: value as string });
        if (expression !== undefined && (typeof next !== "string" || [...next].length > 200)) {
          throw new TypeError("Plotly title expressions must return text of up to 200 characters");
        }
        applyAxis(updatedAxis, target.field, next as string | boolean);
        if (target.field === "direction" && target.range === "data") dataAxes.set(key, target.id);
      }
      layoutRecord[key] = updatedAxis;
    } else {
      legendPosition = value as string;
    }
  }
  validateBars(traces);
  // Check stacked totals against declared Y bounds before changing the figure.
  if (layoutRecord.barmode !== "group") {
    const totals = new Map<string, number>();
    for (const trace of traces.filter(item => item.type === "bar")) {
      const binding = document.bindings.find(item => item.target.kind === "series" && item.target.id === trace.uid && item.target.field === "values");
      const spec = binding ? document.parameters[binding.parameter] : undefined;
      (trace[barValueDimension(trace)] as number[]).forEach((value, index) => {
        const key = JSON.stringify([trace.yaxis ?? "y", trace.xaxis ?? "x", (trace[barCategoryDimension(trace)] as unknown[])[index], value >= 0]);
        const total = (totals.get(key) ?? 0) + value;
        if (!Number.isFinite(total) || (spec?.type === "numbers" &&
            ((spec.min !== undefined && total < spec.min) || (spec.max !== undefined && total > spec.max)))) {
          throw new RangeError("Stacked bar totals must be finite and within the axis bounds");
        }
        totals.set(key, total);
      });
    }
  }
  validateLogAxes(layoutRecord, traces);
  for (const id of document.dataAxes ?? []) dataAxes.set(`${id[0]}axis${id.slice(1)}`, id);
  for (const [key, id] of dataAxes) {
    const axis = layoutRecord[key];
    if (!record(axis)) throw new TypeError(`Unknown Plotly axis: ${id}`);
    const updatedAxis = { ...axis };
    setDataTicks(updatedAxis, id, traces, layoutRecord.barmode);
    layoutRecord[key] = updatedAxis;
  }
  for (const [key, { color, opacity }] of gridStyles) {
    if (color === undefined || opacity === undefined) throw new TypeError("Plotly grid color and opacity require both bindings");
    const axis = layoutRecord[key] as RecordValue;
    axis.gridcolor = gridColor(color, opacity);
    axis.minor = { ...(record(axis.minor) ? axis.minor : {}), gridcolor: gridColor(color, opacity * 0.6) };
  }
  applyBarOrientation(traces, layoutRecord, orientation);
  if (legendPosition !== undefined) {
    const legend = record(layoutRecord.legend) ? layoutRecord.legend : {};
    layoutRecord.legend = { ...legend, ...legendPlacement(legendPosition, traces, layoutRecord) };
  }
  return { ...payload, data, layout };
}
