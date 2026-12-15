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
  | { type: "enum"; value: string; options: string[] };

export type PlotlyBinding = {
  parameter: string;
  expression?: Expression;
  target:
    | { kind: "series"; id: string; field: "points" | "name" | "color" | "dash" }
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

export type PlotlyParameterValues = Record<string, ParameterValues[string] | PlotlyPoints>;
