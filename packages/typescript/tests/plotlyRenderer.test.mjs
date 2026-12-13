import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PlotlyRenderer } from "../dist/index.js";

const pythonFigure = JSON.parse(
  readFileSync(new URL("../../../tests/python/fixtures/v5_plotly_reference.json", import.meta.url), "utf8"),
);
const payload = {
  data: pythonFigure.data,
  layout: pythonFigure.layout,
  config: { responsive: true, displayModeBar: false },
};

function createPlotly() {
  const calls = [];
  return {
    calls,
    async newPlot(...args) {
      calls.push(["newPlot", ...args]);
    },
    async react(...args) {
      calls.push(["react", ...args]);
    },
    purge(...args) {
      calls.push(["purge", ...args]);
    },
  };
}

test("mounts and updates a Python Plotly payload without altering its data", async () => {
  const plotly = createPlotly();
  const renderer = new PlotlyRenderer(plotly);
  const container = {};

  await renderer.mount(container, payload);
  assert.equal(plotly.calls[0][0], "newPlot");
  assert.equal(plotly.calls[0][1], container);
  assert.equal(plotly.calls[0][2], payload.data);
  assert.equal(plotly.calls[0][3], payload.layout);
  assert.equal(plotly.calls[0][4], payload.config);
  assert.equal(typeof payload.data[0].x.bdata, "string");

  await renderer.update(payload);
  assert.equal(plotly.calls[1][0], "react");
  assert.equal(plotly.calls[1][1], container);
  assert.equal(plotly.calls[1][2], payload.data);
  assert.equal(plotly.calls[1][3], payload.layout);
  assert.equal(plotly.calls[1][4], payload.config);

  renderer.destroy();
  assert.deepEqual(plotly.calls[2], ["purge", container]);
});

test("rejects malformed payloads and invalid lifecycle calls", async () => {
  const plotly = createPlotly();
  const renderer = new PlotlyRenderer(plotly);
  const container = {};

  const invalidPayloads = [
    { data: "not-an-array", layout: {}, config: {} },
    { data: [null], layout: {}, config: {} },
    { data: [], layout: [], config: {} },
    { data: [], layout: {}, config: null },
  ];
  for (const invalidPayload of invalidPayloads) {
    await assert.rejects(
      renderer.mount(container, invalidPayload),
      /Plotly payload must contain a data array of trace objects/,
    );
  }
  await assert.rejects(renderer.update(payload), /No Plotly figure is mounted/);
  assert.equal(plotly.calls.length, 0);

  await renderer.mount(container, payload);
  await assert.rejects(renderer.mount(container, payload), /already mounted/);
  renderer.destroy();
  renderer.destroy();
});

test("propagates Plotly.js rendering failures and allows a retry", async () => {
  const failure = new Error("Plotly.js failed");
  let shouldFail = true;
  const plotly = createPlotly();
  const newPlot = plotly.newPlot;
  plotly.newPlot = async (...args) => {
    if (shouldFail) throw failure;
    return newPlot(...args);
  };
  const renderer = new PlotlyRenderer(plotly);

  await assert.rejects(renderer.mount({}, payload), error => error === failure);
  shouldFail = false;
  await renderer.mount({}, payload);
});
