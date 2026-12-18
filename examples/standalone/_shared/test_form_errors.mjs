import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { validateNativeValues, validateDrawingValues, FieldValidationError } from "./form_errors.mjs";
import { evaluateExpression, references } from "../../../packages/typescript/dist/index.js";

function fixture(name) {
  const figure = JSON.parse(readFileSync(new URL(`../../../tests/integration/fixtures/${name}_chart.json`, import.meta.url), "utf8"));
  return { figure, document: figure.parametric,
    values: Object.fromEntries(Object.entries(figure.parametric.parameters).map(([key, spec]) => [key, spec.value])) };
}

test("valid Python figures produce no field errors", () => {
  for (const name of ["bar", "hist"]) {
    const { document, values, figure } = fixture(name);
    assert.equal(validateNativeValues(document, values, figure.layout, figure.data).size, 0);
  }
});

test("bar length and palette mismatches identify all related inputs with actual counts", () => {
  const { document, values } = fixture("bar");
  values["series.reference.values"] = [1, 2];
  values["series.reference.color"] = ["#123456", "#ABCDEF", "#2056A4"];
  const errors = validateNativeValues(document, values);
  assert.match(errors.get("series.reference.values"), /2 valores e 4 categorias/);
  assert.match(errors.get("series.reference.labels"), /quantidades devem ser iguais/);
  assert.match(errors.get("series.reference.color"), /2 barras e 3 cores/);
  assert.equal(errors.size, 3);
});

test("histogram feedback validates palettes against readonly bars and checks statistic labels", () => {
  const { document, values, figure } = fixture("hist");
  values["series.distribution.color"] = ["#123456", "#ABCDEF"];
  values["histogram.statistic"] = "other";
  values["histogram.mean_name"] = " ";
  const errors = validateNativeValues(document, values, figure.layout, figure.data);
  assert.match(errors.get("series.distribution.color"), /30 barras e 2 cores/);
  assert.match(errors.get("histogram.statistic"), /opção válida/);
  assert.match(errors.get("histogram.mean_name"), /nome da legenda/);
  values["series.distribution.color"] = "#123456";
  values["histogram.statistic"] = "median";
  values["histogram.mean_name"] = "Média";
  assert.equal(validateNativeValues(document, values, figure.layout, figure.data).size, 0);
});

test("empty names, invalid colors, duplicate labels and invalid spacing are independent", () => {
  const { document, values } = fixture("bar");
  Object.assign(values, { "series.reference.name": " ", "series.reference.color": "red",
    "series.reference.labels": ["A", "A", "C", "D"], "bars.gap": 2 });
  const errors = validateNativeValues(document, values);
  assert.equal(errors.size, 4);
  assert.match(errors.get("series.reference.labels"), /não podem se repetir/);
  assert.match(new FieldValidationError(errors).message, /4 campos destacados/);
});

test("log-axis errors identify the coordinates and the relevant scale controls", () => {
  const document = { parameters: {
    points: { type: "points", value: [[1, 1]] },
    xscale: { type: "enum", value: "linear", options: ["linear", "log"] },
    yscale: { type: "enum", value: "linear", options: ["linear", "log"] },
  }, bindings: [
    { parameter: "points", target: { kind: "series", id: "a", field: "points" } },
    { parameter: "xscale", target: { kind: "axis", id: "x", field: "scale" } },
    { parameter: "yscale", target: { kind: "axis", id: "y", field: "scale" } },
  ] };
  const errors = validateNativeValues(document, { points: [[0, -1]], xscale: "log", yscale: "log" });
  assert.equal(errors.size, 3);
  assert.match(errors.get("points"), /eixo X.*eixo Y/);
  assert.match(errors.get("xscale"), /maiores que zero/);
});

test("fixed point bounds and stacked totals are highlighted before rendering", () => {
  const { document, values } = fixture("bar");
  document.parameters["series.reference.values"].max = 30;
  document.parameters["series.sample.values"].max = 30;
  values["bars.mode"] = "stack";
  const errors = validateNativeValues(document, values);
  assert.match(errors.get("series.reference.values"), /soma das barras/);
  assert.match(errors.get("series.sample.values"), /soma das barras/);
  assert.match(errors.get("bars.mode"), /limites do eixo/);
  const points = { parameters: { data: { type: "points", value: [[0, 0]], bounds: { x: [0, 100], y: [0, 1] } } },
    bindings: [{ parameter: "data", target: { kind: "series", id: "a", field: "points" } }] };
  assert.match(validateNativeValues(points, { data: [[101, 2]] }).get("data"), /X deve estar entre 0 e 100.*Y deve estar entre 0 e 1/);
});

test("drawing errors use the backend expressions and identify related angle inputs", () => {
  const document = { parameters: {
    theta: { type: "number", value: 45, min: 0, max: 90 },
    theta_receding: { type: "number", value: 25, min: 0, max: 90 },
  }, constraints: [{ message: "theta_receding must be below theta", expression: {
    op: "lt", args: [{ var: "theta_receding" }, { var: "theta" }],
  } }] };
  const evaluator = { evaluateExpression, references };
  const errors = validateDrawingValues(document, { theta: 45, theta_receding: 60 }, evaluator);
  assert.equal(errors.size, 2);
  assert.match(errors.get("theta"), /recuo deve ser menor/);
  assert.equal(validateDrawingValues(document, { theta: 45, theta_receding: 25 }, evaluator).size, 0);
});
