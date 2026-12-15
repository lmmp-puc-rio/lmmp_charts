import assert from "node:assert/strict";
import test from "node:test";
import { PlotlyRenderer } from "../dist/index.js";

function example(kind) {
  const krel = kind === "krel";
  const first = krel ? [[0, 0], [100, 1]] : [[0, 20], [100, -2]];
  const series = krel ? { water: first, oil: [[0, 1], [100, 0]] } : { pc: first };
  const parameters = {};
  const bindings = [];
  for (const [id, points] of Object.entries(series)) {
    const bounds = krel ? { x: [0, 100], y: [0, 1] } : { x: [0, 100] };
    for (const [field, spec] of Object.entries({
      points: { type: "points", value: points, bounds },
      name: { type: "string", value: id },
      color: { type: "color", value: "#2056A4" },
      dash: { type: "enum", value: "solid", options: ["solid", "dot", "dash"] },
    })) {
      const parameter = `series.${id}.${field}`;
      parameters[parameter] = spec;
      bindings.push({ parameter, target: { kind: "series", id, field } });
    }
  }
  parameters.phase = { type: "string", value: "água", format: "label-token" };
  bindings.push({
    parameter: "phase", target: { kind: "axis", id: "x", field: "title" },
    expression: { op: "concat", args: [{ const: "$\\phi_{\\text{" }, { var: "phase" }, { const: "}}\\,[\\%]$" }] },
  });
  return {
    data: Object.entries(series).map(([uid, points]) => ({
      uid, type: "scatter", x: points.map(([x]) => x), y: points.map(([, y]) => y),
    })),
    layout: { xaxis: { type: "linear", range: [0, 100] },
      yaxis: { type: "linear", range: krel ? [0, 1] : [-5, 20], title: { text: krel ? "$K_r$" : "$P_c$" } } },
    config: {},
    parametric: { format: "lmmp-parametric-plotly", version: "1.0.0", parameters, bindings,
      ...(!krel && { dataAxes: ["y"] }) },
  };
}

async function mount(payload) {
  const calls = [];
  const record = async (_, data, layout) => { calls.push({ data, layout }); };
  const renderer = new PlotlyRenderer({ newPlot: record, react: record, purge() {} });
  await renderer.mount({}, payload);
  return { renderer, calls };
}

test("Pc edits phase, points, name and stroke, and recomputes the displayed pressure range", async () => {
  const { renderer, calls } = await mount(example("pc"));
  await renderer.updateParameters({
    phase: "óleo",
    "series.pc.points": [[10, -70], [95, 280]], "series.pc.color": "#ABCDEF", "series.pc.dash": "dot",
    "series.pc.name": "$P_c^{\\mathrm{drenagem}}$",
  });
  const updated = calls.at(-1);
  assert.deepEqual(updated.data[0].x, [10, 95]);
  assert.deepEqual(updated.data[0].line, { color: "#ABCDEF", dash: "dot" });
  assert.equal(updated.data[0].name, "$P_c^{\\mathrm{drenagem}}$");
  assert.deepEqual(updated.layout.xaxis.range, [0, 100]);
  assert.equal(updated.layout.xaxis.title.text, "$\\phi_{\\text{óleo}}\\,[\\%]$");
  assert.ok(updated.layout.yaxis.range[0] <= -70 && updated.layout.yaxis.range[1] >= 280);
  assert.equal(updated.layout.yaxis.title.text, "$P_c$");
  await assert.rejects(renderer.updateParameters({ "series.pc.points": [[101, -1]] }), /Invalid Plotly parameter/);
  await assert.rejects(renderer.updateParameters({ "axes.y.title": "Outro" }), /Unknown Plotly parameter/);
  for (const phase of ["", "{óleo}", "x".repeat(33)]) {
    await assert.rejects(renderer.updateParameters({ phase }), /Invalid Plotly parameter/);
  }
  assert.equal(calls.length, 2);
});

test("KRel edits the saturation phase and curve styles while preserving both physical domains", async () => {
  const { renderer, calls } = await mount(example("krel"));
  await renderer.updateParameters({ phase: "óleo", "series.oil.color": "#A2482C", "series.oil.dash": "dash", "series.oil.name": "Óleo medido" });
  const updated = calls.at(-1);
  assert.equal(updated.layout.xaxis.title.text, "$\\phi_{\\text{óleo}}\\,[\\%]$");
  assert.equal(updated.layout.yaxis.title.text, "$K_r$");
  assert.deepEqual(updated.layout.xaxis.range, [0, 100]);
  assert.deepEqual(updated.layout.yaxis.range, [0, 1]);
  assert.deepEqual(updated.data[1].line, { color: "#A2482C", dash: "dash" });
  assert.equal(updated.data[1].name, "Óleo medido");
  for (const points of [[[0, -0.01]], [[100, 1.01]], [[-1, 0]], [[101, 1]]]) {
    await assert.rejects(renderer.updateParameters({ "series.water.points": points }), /Invalid Plotly parameter/);
  }
  await assert.rejects(renderer.updateParameters({ phase: "{óleo}" }), /Invalid Plotly parameter/);
  assert.equal(calls.length, 2);
});
