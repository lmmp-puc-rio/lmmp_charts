import type { ParametricSvgDocument, ParameterValues } from "./parametricSvg.js";

export interface PlotlyFigurePayload<
  TTrace extends object = object,
  TLayout extends object = object,
  TConfig extends object = object,
> {
  data: TTrace[];
  layout: TLayout;
  config: TConfig;
  parametric?: PlotlyParametricDocument;
}

export interface PlotlyParametricDocument {
  format: "lmmp-parametric-plotly";
  version: "1.0.0";
  document: ParametricSvgDocument;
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

export type PlotlyParameterValues = ParameterValues;
