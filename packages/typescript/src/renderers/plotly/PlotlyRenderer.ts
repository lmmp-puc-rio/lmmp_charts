import { evaluateBindings, validateParametricDocument } from "../../parametric/svg/document.js";
import { applyNativeParameters, escapePlotlyText, validateNativeDocument } from "../../parametric/plotly/document.js";
import type { ParameterValues } from "../../types/parametricSvg.js";
import type {
  PlotlyFigurePayload,
  PlotlyJsApi,
  PlotlyNativeParametricDocument,
  PlotlyParameterValues,
  PlotlyParametricDocument,
} from "../../types/plotly.js";

type PlotlyRecord = Record<string, unknown>;

const pathTargets: Record<string, {
  trace: number;
  arcSamples: number;
  duplicateClosePoint?: boolean;
}> = {
  "rectangle-wetting-region": { trace: 1, arcSamples: 100 },
  "rectangle-interface": { trace: 2, arcSamples: 100 },
  "theta-sector": { trace: 3, arcSamples: 100 },
  "theta-sector-outline": { trace: 4, arcSamples: 100 },
  "rectangle-tangent": { trace: 5, arcSamples: 100 },
  "triangle-wetting-region": { trace: 8, arcSamples: 220, duplicateClosePoint: true },
  "triangle-meniscus": { trace: 9, arcSamples: 220 },
  "receding-angle-arc": { trace: 10, arcSamples: 100 },
  "advancing-angle-arc": { trace: 11, arcSamples: 100 },
  "receding-ray": { trace: 12, arcSamples: 100 },
  "advancing-ray": { trace: 13, arcSamples: 100 },
  "triangle-tangent": { trace: 14, arcSamples: 100 },
};

const colorTargets: Record<string, number[]> = {
  "rectangle-non-wetting-region": [0],
  "triangle-non-wetting-region": [7],
  "rectangle-wetting-region": [1],
  "triangle-wetting-region": [8],
};

const annotationTargets: Record<string, number> = {
  "rectangle-non-wetting-label": 0,
  "rectangle-wetting-label": 1,
  "theta-label": 2,
  "rectangle-rock-label": 3,
  "receding-label": 4,
  "advancing-label": 5,
  "triangle-wetting-label": 6,
  "triangle-non-wetting-label": 7,
  "triangle-rock-label": 8,
};

function isRecord(value: unknown): value is PlotlyRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown, message: string): PlotlyRecord {
  if (!isRecord(value)) throw new TypeError(message);
  return value;
}

function validatePayload(input: unknown): asserts input is PlotlyFigurePayload {
  if (!isRecord(input) ||
      !Array.isArray(input.data) ||
      input.data.some(trace => !isRecord(trace)) ||
      !isRecord(input.layout) ||
      !isRecord(input.config)) {
    throw new TypeError(
      "Plotly payload must contain a data array of trace objects and object-valued layout and config",
    );
  }
}

function validatePlotlyParametricDocument(
  input: unknown,
): PlotlyParametricDocument | PlotlyNativeParametricDocument | undefined {
  if (!isRecord(input) || input.parametric === undefined) return undefined;
  const parametric = input.parametric;
  if (!isRecord(parametric) ||
      parametric.format !== "lmmp-parametric-plotly" ||
      parametric.version !== "1.0.0") {
    throw new TypeError("Unsupported parametric Plotly document");
  }
  if (!Object.hasOwn(parametric, "document")) return validateNativeDocument(parametric);
  if (Object.keys(parametric).length !== 3) throw new TypeError("Unsupported parametric Plotly document");
  const document = validateParametricDocument(parametric.document);
  const expectedParameters = [
    "theta",
    "theta_advancing",
    "theta_receding",
    "wetting.name",
    "wetting.color",
    "non_wetting.name",
    "non_wetting.color",
    "rock.name",
  ];
  if (Object.keys(document.parameters).length !== expectedParameters.length ||
      expectedParameters.some(name => !Object.prototype.hasOwnProperty.call(document.parameters, name))) {
    throw new TypeError("Parametric Plotly document has an unsupported parameter set");
  }
  return { format: parametric.format, version: parametric.version, document };
}

function readPathTokens(path: string): Array<string | number> {
  if (path.length > 50_000) throw new RangeError("Plotly path is too long");
  const tokenPattern = /([MLCAZ])|([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/y;
  const tokens: Array<string | number> = [];
  let position = 0;
  while (position < path.length) {
    while (position < path.length && /[\s,]/.test(path[position]!)) position++;
    if (position === path.length) break;
    tokenPattern.lastIndex = position;
    const match = tokenPattern.exec(path);
    if (!match) throw new TypeError("Unsupported Plotly path syntax");
    tokens.push(match[1] ?? Number(match[2]));
    position = tokenPattern.lastIndex;
    if (tokens.length > 8_192) throw new RangeError("Plotly path is too complex");
  }
  return tokens;
}

function sampleArc(
  start: [number, number],
  rxInput: number,
  ryInput: number,
  rotation: number,
  largeArc: number,
  sweep: number,
  end: [number, number],
  samples: number,
): Array<[number, number]> {
  if (![rxInput, ryInput, rotation, largeArc, sweep, ...start, ...end].every(Number.isFinite) ||
      rxInput < 0 || ryInput < 0 ||
      (largeArc !== 0 && largeArc !== 1) ||
      (sweep !== 0 && sweep !== 1)) {
    throw new TypeError("Invalid SVG arc parameters in Plotly binding");
  }
  if (rxInput === 0 || ryInput === 0 || start[0] === end[0] && start[1] === end[1]) {
    return Array.from({ length: samples - 1 }, (_, index) => {
      const t = (index + 1) / (samples - 1);
      return [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t];
    });
  }

  const phi = rotation * Math.PI / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  // The interfacial paths already use chart coordinates. Only the SVG group
  // applies a vertical reflection, so sample the arc in the path's own frame.
  const dx = (start[0] - end[0]) / 2;
  const dy = (start[1] - end[1]) / 2;
  let rx = rxInput;
  let ry = ryInput;
  const xPrime = cosPhi * dx + sinPhi * dy;
  const yPrime = -sinPhi * dx + cosPhi * dy;
  const radiiScale = xPrime ** 2 / rx ** 2 + yPrime ** 2 / ry ** 2;
  if (radiiScale > 1) {
    const scale = Math.sqrt(radiiScale);
    rx *= scale;
    ry *= scale;
  }

  const numerator = Math.max(0, rx ** 2 * ry ** 2 - rx ** 2 * yPrime ** 2 - ry ** 2 * xPrime ** 2);
  const denominator = rx ** 2 * yPrime ** 2 + ry ** 2 * xPrime ** 2;
  const sign = largeArc === sweep ? -1 : 1;
  const coefficient = denominator === 0 ? 0 : sign * Math.sqrt(numerator / denominator);
  const centerXPrime = coefficient * rx * yPrime / ry;
  const centerYPrime = coefficient * -ry * xPrime / rx;
  const centerX = cosPhi * centerXPrime - sinPhi * centerYPrime + (start[0] + end[0]) / 2;
  const centerY = sinPhi * centerXPrime + cosPhi * centerYPrime + (start[1] + end[1]) / 2;
  const unitStartX = (xPrime - centerXPrime) / rx;
  const unitStartY = (yPrime - centerYPrime) / ry;
  const unitEndX = (-xPrime - centerXPrime) / rx;
  const unitEndY = (-yPrime - centerYPrime) / ry;
  const startAngle = Math.atan2(unitStartY, unitStartX);
  let delta = Math.atan2(
    unitStartX * unitEndY - unitStartY * unitEndX,
    unitStartX * unitEndX + unitStartY * unitEndY,
  );
  if (sweep === 0 && delta > 0) delta -= 2 * Math.PI;
  if (sweep === 1 && delta < 0) delta += 2 * Math.PI;

  return Array.from({ length: samples - 1 }, (_, index) => {
    const angle = startAngle + delta * (index + 1) / (samples - 1);
    const x = centerX + cosPhi * rx * Math.cos(angle) - sinPhi * ry * Math.sin(angle);
    const y = centerY + sinPhi * rx * Math.cos(angle) + cosPhi * ry * Math.sin(angle);
    return [x, y];
  });
}

function pathToPoints(
  path: string,
  arcSamples: number,
  duplicateClosePoint: boolean,
): Array<[number, number]> {
  const tokens = readPathTokens(path);
  const points: Array<[number, number]> = [];
  let cursor = 0;
  let current: [number, number] | undefined;
  let first: [number, number] | undefined;
  let commands = 0;

  const readNumber = (): number => {
    const value = tokens[cursor++];
    if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 1_000_000) {
      throw new TypeError("Invalid coordinate in Plotly path");
    }
    return value;
  };
  const readPoint = (): [number, number] => [readNumber(), readNumber()];

  while (cursor < tokens.length) {
    const command = tokens[cursor++];
    if (typeof command !== "string") throw new TypeError("Plotly path command expected");
    if (++commands > 1_000) throw new RangeError("Plotly path has too many commands");

    if (command === "M") {
      current = readPoint();
      first = current;
      points.push(current);
    } else if (command === "L") {
      if (!current) throw new TypeError("Plotly path must start with M");
      current = readPoint();
      points.push(current);
    } else if (command === "C") {
      if (!current) throw new TypeError("Plotly path must start with M");
      const p0 = current;
      const p1 = readPoint();
      const p2 = readPoint();
      const p3 = readPoint();
      for (let index = 1; index < 220; index++) {
        const t = index / 219;
        const u = 1 - t;
        points.push([
          u ** 3 * p0[0] + 3 * u ** 2 * t * p1[0] + 3 * u * t ** 2 * p2[0] + t ** 3 * p3[0],
          u ** 3 * p0[1] + 3 * u ** 2 * t * p1[1] + 3 * u * t ** 2 * p2[1] + t ** 3 * p3[1],
        ]);
      }
      current = p3;
    } else if (command === "A") {
      if (!current) throw new TypeError("Plotly path must start with M");
      const rx = readNumber();
      const ry = readNumber();
      const rotation = readNumber();
      const largeArc = readNumber();
      const sweep = readNumber();
      const end = readPoint();
      points.push(...sampleArc(current, rx, ry, rotation, largeArc, sweep, end, arcSamples));
      current = end;
    } else if (command === "Z") {
      if (!first || !current) throw new TypeError("Invalid Plotly path close command");
      if (duplicateClosePoint && (current[0] !== first[0] || current[1] !== first[1])) {
        points.push(current);
      }
      if (current[0] !== first[0] || current[1] !== first[1]) points.push(first);
      current = first;
    } else {
      throw new TypeError("Unsupported Plotly path command");
    }
  }
  if (points.length < 2) throw new TypeError("Plotly path must contain at least two points");
  return points;
}

function validatePaint(value: string): void {
  const namedOrHex = /^(?:none|transparent|currentColor|[a-zA-Z]{1,24}|#[\da-fA-F]{3,8})$/;
  const functional = /^rgba?\(\s*\d{1,3}(?:\.\d+)?%?\s*,\s*\d{1,3}(?:\.\d+)?%?\s*,\s*\d{1,3}(?:\.\d+)?%?(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/;
  if (!namedOrHex.test(value) && !functional.test(value)) {
    throw new TypeError("Unsafe or unsupported Plotly paint value");
  }
}

function applyPatches<TTrace extends object, TLayout extends object, TConfig extends object>(
  payload: PlotlyFigurePayload<TTrace, TLayout, TConfig>,
  patches: ReturnType<typeof evaluateBindings>,
): PlotlyFigurePayload<TTrace, TLayout, TConfig> {
  const data = payload.data.map(trace => ({ ...trace }));
  const layout = { ...payload.layout };
  const layoutRecord = asRecord(layout, "Invalid Plotly layout");
  const annotations = layoutRecord.annotations;
  if (!Array.isArray(annotations)) throw new TypeError("Plotly layout annotations are missing");
  const mutableAnnotations = annotations.map(annotation => ({ ...asRecord(annotation, "Invalid Plotly annotation") }));
  layoutRecord.annotations = mutableAnnotations;

  for (const patch of patches) {
    if (patch.attribute === "d" && typeof patch.value === "string") {
      const target = pathTargets[patch.target];
      if (!target || target.trace >= data.length) throw new TypeError("Unknown Plotly path binding");
      const points = pathToPoints(
        patch.value,
        target.arcSamples,
        target.duplicateClosePoint ?? false,
      );
      const trace = asRecord(data[target.trace], "Invalid Plotly trace target");
      trace.x = points.map(point => point[0]);
      trace.y = points.map(point => point[1]);
      continue;
    }
    if (patch.attribute === "fill" && typeof patch.value === "string") {
      const targets = colorTargets[patch.target];
      if (!targets) throw new TypeError("Unknown Plotly fill binding");
      validatePaint(patch.value);
      for (const index of targets) {
        const trace = asRecord(data[index], "Invalid Plotly fill target");
        trace.fillcolor = patch.value;
        const line = { ...asRecord(trace.line, "Invalid Plotly trace line") };
        line.color = patch.value;
        trace.line = line;
      }
      continue;
    }
    if (patch.attribute === "textContent" && typeof patch.value === "string") {
      const index = annotationTargets[patch.target];
      if (index === undefined || index >= mutableAnnotations.length) {
        throw new TypeError("Unknown Plotly annotation binding");
      }
      mutableAnnotations[index]!.text = escapePlotlyText(patch.value);
      continue;
    }
    throw new TypeError("Unsupported Plotly binding attribute or value");
  }

  return { ...payload, data, layout };
}

export class PlotlyRenderer<
  TTrace extends object = object,
  TLayout extends object = object,
  TConfig extends object = object,
> {
  private container: HTMLElement | undefined;
  private mounting = false;
  private payload: PlotlyFigurePayload<TTrace, TLayout, TConfig> | undefined;
  private parametricDocument: PlotlyParametricDocument | PlotlyNativeParametricDocument | undefined;
  private parameterOverrides: PlotlyParameterValues = {};
  private updateQueue = Promise.resolve();
  private pendingUpdates = 0;

  constructor(private readonly plotly: PlotlyJsApi<TTrace, TLayout, TConfig>) {
    if (!plotly ||
        typeof plotly.newPlot !== "function" ||
        typeof plotly.react !== "function" ||
        typeof plotly.purge !== "function") {
      throw new TypeError("PlotlyRenderer requires a Plotly.js instance");
    }
  }

  async mount(
    container: HTMLElement,
    input: PlotlyFigurePayload<TTrace, TLayout, TConfig>,
  ): Promise<void> {
    if (this.container || this.mounting) {
      throw new Error("A Plotly figure is already mounted");
    }
    validatePayload(input);
    const document = validatePlotlyParametricDocument(input);
    const figure = document && "bindings" in document ? applyNativeParameters(input, document, {}) : input;

    this.mounting = true;
    try {
      await this.plotly.newPlot(container, figure.data, figure.layout, figure.config);
      this.container = container;
      this.payload = input;
      this.parametricDocument = document;
      this.parameterOverrides = {};
    } finally {
      this.mounting = false;
    }
  }

  async update(input: PlotlyFigurePayload<TTrace, TLayout, TConfig>): Promise<void> {
    const container = this.container;
    if (!container) throw new Error("No Plotly figure is mounted");
    return this.enqueueUpdate(async () => {
      validatePayload(input);
      const document = validatePlotlyParametricDocument(input);
      const figure = document && "bindings" in document ? applyNativeParameters(input, document, {}) : input;
      await this.plotly.react(container, figure.data, figure.layout, figure.config);
      this.payload = input;
      this.parametricDocument = document;
      this.parameterOverrides = {};
    });
  }

  async updateParameters(overrides: PlotlyParameterValues): Promise<void> {
    const container = this.container;
    if (!container) throw new Error("No Plotly figure is mounted");
    const snapshot = structuredClone(overrides);
    return this.enqueueUpdate(async () => {
      const payload = this.payload!;
      const document = this.parametricDocument;
      if (!document) throw new Error("The mounted Plotly payload has no parametric document");

      const nextOverrides = { ...this.parameterOverrides, ...snapshot };
      const updated = "bindings" in document
        ? applyNativeParameters(payload, document, nextOverrides)
        : applyPatches(payload, evaluateBindings(document.document, nextOverrides as ParameterValues));
      await this.plotly.react(container, updated.data, updated.layout, updated.config);
      this.parameterOverrides = nextOverrides;
    });
  }

  private enqueueUpdate(operation: () => Promise<void>): Promise<void> {
    this.pendingUpdates++;
    const result = this.updateQueue.then(operation).finally(() => { this.pendingUpdates--; });
    this.updateQueue = result.catch(() => {});
    return result;
  }

  destroy(): void {
    if (this.mounting) throw new Error("Cannot destroy a Plotly figure while it is mounting");
    if (this.pendingUpdates) throw new Error("Cannot destroy a Plotly figure while it is updating");
    if (!this.container) return;
    this.plotly.purge(this.container);
    this.container = undefined;
    this.payload = undefined;
    this.parametricDocument = undefined;
    this.parameterOverrides = {};
  }
}
