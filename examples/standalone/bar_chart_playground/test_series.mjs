import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { addBarSeries, maxBarSeries } from "../_shared/bar_series.mjs";
import { PlotlyRenderer } from "../../../packages/typescript/dist/index.js";

function fixture() {
  return JSON.parse(readFileSync(new URL("../../../tests/integration/fixtures/bar_chart.json", import.meta.url), "utf8"));
}

test("adding a local series preserves current parameters and keeps the original figure immutable", async () => {
  const source = fixture();
  const original = structuredClone(source);
  const next = addBarSeries(source, {
    "series.reference.labels": ["One", "Two", "Three", "Four"],
    "series.reference.values": [9, 8, 7, 6],
    "series.reference.name": "Nome editado",
    "bars.mode": "stack", "bars.gap": 0.15, "axes.y.title": "$N$",
  });
  assert.deepEqual(source, original);
  assert.equal(next.data.length, 3);
  assert.equal(next.data[2].uid, "series_3");
  assert.deepEqual(next.parametric.parameters["series.series_3.values"].value, [9, 8, 7, 6]);
  assert.deepEqual(next.parametric.parameters["series.series_3.labels"].value, ["One", "Two", "Three", "Four"]);
  assert.equal(typeof next.parametric.parameters["series.series_3.color"].value, "string");
  const calls = [];
  const record = async (_, data, layout) => calls.push(structuredClone({ data, layout }));
  const renderer = new PlotlyRenderer({ newPlot: record, react: record, purge() {} });
  await renderer.mount({}, source);
  await renderer.update(next);
  assert.equal(calls.at(-1).data[0].name, "Nome editado");
  assert.equal(calls.at(-1).layout.barmode, "stack");
  assert.equal(calls.at(-1).layout.bargap, 0.15);
  assert.equal(calls.at(-1).layout.yaxis.title.text, "$N$");
  await renderer.updateParameters({ "series.series_3.name": "$N_p$", "series.series_3.values": [4, 5, 6, 7] });
  assert.equal(calls.at(-1).data[2].name, "$N_p$");
  assert.deepEqual(calls.at(-1).data[2].y, [4, 5, 6, 7]);
});

test("series IDs stay unique and the playground respects the 32-series limit", () => {
  let figure = fixture();
  while (figure.data.length < maxBarSeries) figure = addBarSeries(figure);
  assert.equal(new Set(figure.data.map(trace => trace.uid)).size, maxBarSeries);
  assert.throws(() => addBarSeries(figure), /32/);
});

test("invalid current input is rejected by the renderer before repainting", async () => {
  const source = fixture();
  const next = addBarSeries(source, { "series.reference.values": [1] });
  const renderer = new PlotlyRenderer({ newPlot: async () => {}, react: async () => assert.fail("must not repaint"), purge() {} });
  await renderer.mount({}, source);
  await assert.rejects(renderer.update(next), /matching lengths/);
  await assert.rejects(renderer.update(addBarSeries(source, { "bars.mode": "stack", "series.reference.color": ["#123456"] })), /colors/);
  assert.throws(() => addBarSeries(source, { unknown: 2 }), /desconhecido/);
});
