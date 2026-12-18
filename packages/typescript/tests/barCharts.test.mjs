import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PlotlyRenderer } from "../dist/index.js";

function fixture(name) {
  return JSON.parse(readFileSync(new URL(`../../../tests/integration/fixtures/${name}_chart.json`, import.meta.url), "utf8"));
}

async function mount(name) {
  const calls = [];
  const record = async (_, data, layout) => calls.push(structuredClone({ data, layout }));
  const renderer = new PlotlyRenderer({ newPlot: record, react: record, purge() {} });
  const payload = fixture(name);
  await renderer.mount({}, payload);
  return { renderer, calls, payload };
}

test("Python BarChart fixture supports grouping, stacking and independent gaps", async () => {
  const { renderer, calls } = await mount("bar");
  await renderer.updateParameters({ "bars.mode": "stack", "bars.gap": 0.2, "bars.group_gap": 0.1,
    "series.sample.values": [50, 18, 24, 20] });
  const { layout, data } = calls.at(-1);
  assert.equal(layout.barmode, "stack");
  assert.equal(layout.bargap, 0.2);
  assert.equal(layout.bargroupgap, 0.1);
  assert.ok(layout.yaxis.range[1] >= 62);
  assert.deepEqual(layout.xaxis.categoryarray, ["A", "B", "C", "D"]);
  assert.deepEqual(data[1].y, [50, 18, 24, 20]);
});

test("bar colors can switch between one color per series and one per bar", async () => {
  const { renderer, calls, payload } = await mount("bar");
  const initial = structuredClone(payload);
  const colors = ["#123456", "#ABCDEF", "#2056A4", "#A2482C"];
  await renderer.updateParameters({ "series.reference.color": colors, "series.sample.color": "#345678",
    "series.reference.name": "$N_p$" });
  assert.deepEqual(calls.at(-1).data[0].marker.color, colors);
  assert.equal(calls.at(-1).data[1].marker.color, "#345678");
  assert.equal(calls.at(-1).data[0].name, "$N_p$");
  assert.deepEqual(payload, initial);
});

test("bar updates validate labels, values and palettes atomically and recover", async () => {
  const { renderer, calls } = await mount("bar");
  for (const updates of [
    { "series.reference.values": [1] }, { "series.reference.labels": ["A", "A", "C", "D"] },
    { "series.sample.color": ["#123456"] }, { "bars.gap": 1.1 }, { "bars.mode": "unknown" },
    { "series.reference.values": [1, 2, NaN, 4] },
  ]) await assert.rejects(renderer.updateParameters(updates));
  assert.equal(calls.length, 1);
  await renderer.updateParameters({ "series.reference.values": [1, 2], "series.reference.labels": ["One", "Two"] });
  assert.deepEqual(calls.at(-1).data[0].y, [1, 2]);
  assert.deepEqual(calls.at(-1).data[0].x, ["One", "Two"]);
  assert.equal(calls.length, 2);
});

test("histogram frontend edits style and selects Python-computed mean or median", async () => {
  const { renderer, calls, payload } = await mount("hist");
  const initial = structuredClone(payload);
  await renderer.updateParameters({
    "histogram.statistic": "median", "histogram.line_color": "#123456", "histogram.line_dash": "dash",
    "histogram.mean_name": "Média da amostra", "histogram.median_name": "Mediana da amostra",
    "series.distribution.name": "$N_p$", "series.distribution.color": "#345678",
    "axes.y.title": "Contagem de gargantas", "axes.x.title": "$d$",
  });
  const { data, layout } = calls.at(-1);
  assert.deepEqual(data[0].x, initial.data[0].x);
  assert.deepEqual(data[0].width, initial.data[0].width);
  assert.deepEqual(data[0].y, initial.data[0].y);
  assert.equal(data[0].marker.color, "#345678");
  assert.equal(data[0].name, "$N_p$");
  assert.equal(layout.shapes[0].x0, initial.layout.shapes[0].x0);
  assert.equal(layout.shapes[1].x0, initial.layout.shapes[1].x0);
  assert.equal(layout.shapes[0].visible, false);
  assert.equal(layout.shapes[1].visible, true);
  assert.equal(layout.shapes[1].name, "Mediana da amostra");
  assert.equal(layout.shapes[0].yref, "paper");
  assert.equal(layout.shapes[1].line.color, "#123456");
  assert.equal(layout.shapes[1].line.dash, "dash");
  assert.equal(layout.yaxis.title.text, "Contagem de gargantas");
  assert.equal(layout.xaxis.title.text, "$d$");
  assert.deepEqual(layout.xaxis.range, initial.layout.xaxis.range);
  assert.deepEqual(layout.yaxis.range, initial.layout.yaxis.range);
  assert.equal(layout.xaxis.type, "linear");
  assert.equal(layout.yaxis.type, "linear");
  await renderer.updateParameters({ "histogram.statistic": "mean" });
  assert.equal(calls.at(-1).layout.shapes[0].visible, true);
  assert.equal(calls.at(-1).layout.shapes[0].name, "Média da amostra");
  assert.equal(calls.at(-1).layout.shapes[1].visible, false);
  assert.deepEqual(payload, initial);
});

test("histogram rejects data, axes and unsupported frontend edits before repainting", async () => {
  const { renderer, calls } = await mount("hist");
  for (const updates of [
    { "histogram.bin_edges": [0, 0, 1] }, { "histogram.bin_edges": [0, 1] },
    { "histogram.bin_edges": [0, Infinity] }, { "histogram.mean": NaN },
    { "series.distribution.values": [-1] }, { "series.distribution.values": [] },
    { "histogram.samples": [1, 2] }, { "histogram.bins": 20 }, { "axes.x.scale": "log" }, { "axes.y.scale": "log" },
    { "axes.y.show_grid": true }, { "bars.orientation": "h" }, { "histogram.statistic": "unknown" },
    { "histogram.mean_name": " " }, { "series.distribution.color": ["#123456"] },
  ]) await assert.rejects(renderer.updateParameters(updates));
  assert.equal(calls.length, 1);
  await renderer.updateParameters({ "histogram.statistic": "median" });
  assert.equal(calls.at(-1).layout.shapes[1].x0, calls[0].layout.shapes[1].x0);
});

test("vertical markers are limited to named line shapes in X and paper coordinates", async () => {
  for (const change of [{ type: "rect" }, { yref: "y" }, { xref: "paper" }, { templateitemname: "other" }]) {
    const payload = fixture("hist");
    Object.assign(payload.layout.shapes[0], change);
    const renderer = new PlotlyRenderer({ newPlot: async () => {}, react: async () => assert.fail("must not repaint"), purge() {} });
    await assert.rejects(renderer.mount({}, payload), /marker/);
  }
});

test("bar orientation switches categories, values, titles and stacking axes together", async () => {
  const { renderer, calls } = await mount("bar");
  await renderer.updateParameters({ "bars.orientation": "h", "bars.mode": "relative",
    "series.reference.values": [20, 30, 40, 50], "axes.x.title": "Categorias", "axes.y.title": "Valores" });
  const { data, layout } = calls.at(-1);
  assert.equal(data[0].orientation, "h");
  assert.deepEqual(data[0].x, [20, 30, 40, 50]);
  assert.deepEqual(data[0].y, ["A", "B", "C", "D"]);
  assert.equal(layout.xaxis.title.text, "Valores");
  assert.equal(layout.yaxis.title.text, "Categorias");
  assert.equal(layout.yaxis.type, "category");
  assert.ok(layout.xaxis.range[1] >= 70);
  await renderer.updateParameters({ "bars.orientation": "v" });
  assert.deepEqual(calls.at(-1).data[0].y, [20, 30, 40, 50]);
  assert.equal(calls.at(-1).layout.xaxis.title.text, "Categorias");
  await assert.rejects(renderer.updateParameters({ "axes.x.scale": "log" }), /Unknown/);
});

test("a Python figure that starts horizontal remains editable and can become vertical", async () => {
  const { renderer, calls } = await mount("bar_horizontal");
  await renderer.updateParameters({ "series.reference.values": [2, 3, 4, 5], "axes.y.title": "Total", "bars.mode": "stack" });
  assert.deepEqual(calls.at(-1).data[0].x, [2, 3, 4, 5]);
  assert.equal(calls.at(-1).layout.xaxis.title.text, "Total");
  await renderer.updateParameters({ "bars.orientation": "v" });
  assert.deepEqual(calls.at(-1).data[0].y, [2, 3, 4, 5]);
  assert.equal(calls.at(-1).layout.yaxis.title.text, "Total");
});

test("statistic visibility expressions require boolean output and declared references", async () => {
  for (const expression of [{ const: 1 }, { var: "not_declared" }]) {
    const payload = fixture("hist");
    payload.parametric.bindings.find(binding => binding.target.field === "visible").expression = expression;
    const renderer = new PlotlyRenderer({ newPlot: async () => assert.fail("must not draw"), react: async () => {}, purge() {} });
    await assert.rejects(renderer.mount({}, payload));
  }
});
