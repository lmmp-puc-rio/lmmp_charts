import type { PlotlyFigurePayload, PlotlyJsApi } from "../../types/plotly.js";

type PlotlyRecord = Record<string, unknown>;

function isRecord(value: unknown): value is PlotlyRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

export class PlotlyRenderer<
  TTrace extends object = object,
  TLayout extends object = object,
  TConfig extends object = object,
> {
  private container: HTMLElement | undefined;
  private mounting = false;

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

    this.mounting = true;
    try {
      await this.plotly.newPlot(container, input.data, input.layout, input.config);
      this.container = container;
    } finally {
      this.mounting = false;
    }
  }

  async update(input: PlotlyFigurePayload<TTrace, TLayout, TConfig>): Promise<void> {
    const container = this.container;
    if (!container) throw new Error("No Plotly figure is mounted");
    validatePayload(input);
    await this.plotly.react(container, input.data, input.layout, input.config);
  }

  destroy(): void {
    if (this.mounting) throw new Error("Cannot destroy a Plotly figure while it is mounting");
    if (!this.container) return;
    this.plotly.purge(this.container);
    this.container = undefined;
  }
}
