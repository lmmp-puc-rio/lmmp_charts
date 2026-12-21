import type { ParametricSvgDocument, ParameterValues } from "./parametricSvg.js";
import type { Expression } from "../parametric/expressions/evaluator.js";

export interface PlotlyFigurePayload<
  TTrace extends object = object,
  TLayout extends object = object,
  TConfig extends object = object,
> {
  data: TTrace[];
  layout: TLayout;
  config: TConfig;
  parametric?: PlotlyParametricDocument | PlotlyNativeParametricDocument;
}

export interface PlotlyParametricDocument {
  format: "lmmp-parametric-plotly";
  version: "1.0.0";
  document: ParametricSvgDocument;
}

export type PlotlyPoints = readonly (readonly [number, number])[];
type PlotlyPointBounds = Partial<Record<"x" | "y", readonly [number, number]>>;

export type PlotlyParameterSpec =
  | { type: "points"; value: PlotlyPoints; bounds?: PlotlyPointBounds }
  | { type: "string"; value: string; format?: "label-token" }
  | { type: "color"; value: string }
  | { type: "boolean"; value: boolean }
  | { type: "number"; value: number }
  | { type: "numbers"; value: readonly number[]; min?: number; max?: number }
  | { type: "coordinate"; value: number }
  | { type: "labels"; value: readonly (string | number)[]; min?: number; max?: number }
  | { type: "colors"; value: string | readonly string[] }
  | { type: "enum"; value: string; options: string[] };

export type PlotlyBinding = {
  parameter: string;
  expression?: Expression;
  target:
    | { kind: "series"; id: string; field: "points" | "name" | "color" | "dash" | "values" | "labels" | "bin_edges" }
    | { kind: "shape"; id: string; field: "x" | "visible" | "name" | "color" | "dash" }
    | { kind: "bars"; id: "bars"; field: "mode" | "gap" | "group_gap" | "orientation" }
    | { kind: "axis"; id: string; field: "title" | "scale" | "show_grid" | "grid_color" | "grid_opacity" }
    | { kind: "axis"; id: string; field: "direction"; range?: "data" }
    | { kind: "legend"; id: "legend"; field: "position" };
};

export interface PlotlyNativeParametricDocument {
  format: "lmmp-parametric-plotly";
  version: "1.0.0";
  parameters: Record<string, PlotlyParameterSpec>;
  bindings: PlotlyBinding[];
  dataAxes?: string[];
}

export type ParametricPlotlyFigurePayload<
  TTrace extends object = object,
  TLayout extends object = object,
  TConfig extends object = object,
> = PlotlyFigurePayload<TTrace, TLayout, TConfig> & {
  parametric: PlotlyParametricDocument;
};

export interface PlotlyJsApi<
  TTrace extends object = object,
  TLayout extends object = object,
  TConfig extends object = object,
> {
  newPlot(
    target: HTMLElement,
    data: TTrace[],
    layout: TLayout,
    config: TConfig,
  ): Promise<unknown>;
  react(
    target: HTMLElement,
    data: TTrace[],
    layout: TLayout,
    config: TConfig,
  ): Promise<unknown>;
  purge(target: HTMLElement): void;
}

export type PlotlyParameterValues = Record<string, ParameterValues[string] | PlotlyPoints | readonly (string | number)[]>;
