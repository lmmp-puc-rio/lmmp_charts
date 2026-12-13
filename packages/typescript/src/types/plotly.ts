export interface PlotlyFigurePayload<
  TTrace extends object = object,
  TLayout extends object = object,
  TConfig extends object = object,
> {
  data: TTrace[];
  layout: TLayout;
  config: TConfig;
}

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
