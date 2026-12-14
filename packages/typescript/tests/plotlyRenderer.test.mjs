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

const constant = value => ({ const: value });
const variable = name => ({ var: name });
const operation = (name, ...args) => ({ op: name, args });
const command = (cmd, ...values) => ({ cmd, values });
const point = (x, y) => [constant(x), constant(y)];

function createParametricDocument() {
  const parameters = {
    theta: { type: "number", value: 45, min: 0, max: 89.999, unit: "deg" },
    theta_advancing: { type: "number", value: 75, min: 0, max: 89.999, unit: "deg" },
    theta_receding: { type: "number", value: 25, min: 0, max: 89.999, unit: "deg" },
    "wetting.name": { type: "string", value: "Salmoura" },
    "wetting.color": { type: "string", value: "#4472C4" },
    "non_wetting.name": { type: "string", value: "CO2" },
    "non_wetting.color": { type: "string", value: "#FF0000" },
    "rock.name": { type: "string", value: "Bentheimer" },
  };
  const angleDegrees = angle => operation("radians", angle);
  const theta = variable("theta");
  const x = operation("cos", angleDegrees(theta));
  const y = operation("sin", angleDegrees(theta));
  const pathTargets = [
    "rectangle-wetting-region",
    "rectangle-interface",
    "theta-sector",
    "theta-sector-outline",
    "rectangle-tangent",
    "triangle-wetting-region",
    "triangle-meniscus",
    "receding-angle-arc",
    "advancing-angle-arc",
    "receding-ray",
    "advancing-ray",
    "triangle-tangent",
  ];
  const bindings = pathTargets.map(target => ({
    target,
    attribute: "d",
    expression: {
      op: "path",
      commands: [
        command("M", ...point(6.15, 11)),
        target === "rectangle-interface"
          ? command("C",
            constant(6.15), constant(11),
            constant(7.45), constant(14.45),
            constant(8.45), constant(15.3))
          : target === "triangle-meniscus"
            ? command("A",
              operation("abs", operation("div", constant(2.82),
                operation("cos", operation("radians", operation("add", theta, constant(30)))))),
              operation("abs", operation("div", constant(2.82),
                operation("cos", operation("radians", operation("add", theta, constant(30)))))),
              constant(0), constant(0), constant(1), constant(5.812), constant(8.754))
            : command("L", operation("add", constant(6.15), x), operation("add", constant(11), y)),
      ],
    },
  }));
  for (const [target, name] of [
    ["rectangle-non-wetting-region", "non_wetting.color"],
    ["triangle-non-wetting-region", "non_wetting.color"],
    ["rectangle-wetting-region", "wetting.color"],
    ["triangle-wetting-region", "wetting.color"],
  ]) {
    bindings.push({ target, attribute: "fill", expression: variable(name) });
  }
  for (const [target, name] of [
    ["rectangle-non-wetting-label", "non_wetting.name"],
    ["rectangle-wetting-label", "wetting.name"],
    ["rectangle-rock-label", "rock.name"],
    ["triangle-wetting-label", "wetting.name"],
    ["triangle-non-wetting-label", "non_wetting.name"],
    ["triangle-rock-label", "rock.name"],
  ]) {
    bindings.push({ target, attribute: "textContent", expression: variable(name) });
  }
  for (const [target, label, name] of [
    ["theta-label", "θ = ", "theta"],
    ["receding-label", "θᵣ = ", "theta_receding"],
    ["advancing-label", "θₐ = ", "theta_advancing"],
  ]) {
    bindings.push({
      target,
      attribute: "textContent",
      expression: operation("concat", constant(label), variable(name), constant("°")),
    });
  }
  return {
    format: "lmmp-parametric-svg",
    version: "1.0.0",
    svg: "<svg xmlns=\"http://www.w3.org/2000/svg\"/>",
    parameters,
    bindings,
    constraints: [
      { expression: operation("gt", variable("theta"), constant(0)), message: "theta must be positive" },
      { expression: operation("lt", variable("theta"), constant(90)), message: "theta must be below 90 degrees" },
      {
        expression: operation("lt", variable("theta_receding"), variable("theta")),
        message: "theta_receding must be below theta",
      },
      {
        expression: operation("lt", variable("theta"), variable("theta_advancing")),
        message: "theta must be below theta_advancing",
      },
      {
        expression: operation("lt", variable("theta_advancing"), constant(90)),
        message: "theta_advancing must be below 90 degrees",
      },
    ],
  };
}

const parametricPayload = {
  ...payload,
  parametric: {
    format: "lmmp-parametric-plotly",
    version: "1.0.0",
    document: createParametricDocument(),
  },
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

function nativePayload() {
  return {
    data: [
      { type: "scatter", uid: "other", x: [1], y: [2] },
      { type: "scatter", uid: "series", x: [0, 1], y: [1, 3], line: { width: 3 } },
    ],
    layout: { xaxis: { type: "linear" }, yaxis: { type: "linear" } },
    config: {},
    parametric: {
      format: "lmmp-parametric-plotly", version: "1.0.0",
      parameters: {
        "series.series.points": { type: "points", value: [[0, 1], [1, 3]] },
        "series.series.name": { type: "string", value: "Série" },
        "series.series.color": { type: "color", value: "#2056A4" },
        "series.series.dash": { type: "enum", value: "solid", options: ["solid", "dash"] },
        "axes.x.title": { type: "string", value: "Saturação" },
        "axes.x.scale": { type: "enum", value: "linear", options: ["linear", "log"] },
        "axes.x.direction": { type: "enum", value: "ascending", options: ["ascending", "descending"] },
      },
      bindings: [
        ...["points", "name", "color", "dash"].map(field => ({
          parameter: `series.series.${field}`, target: { kind: "series", id: "series", field },
        })),
        ...["title", "scale", "direction"].map(field => ({
          parameter: `axes.x.${field}`, target: { kind: "axis", id: "x", field },
        })),
      ],
    },
  };
}

test("applies native series and axis bindings in a batch and repaints by stable trace ID", async () => {
  const plotly = createPlotly();
  const renderer = new PlotlyRenderer(plotly);
  const input = nativePayload();
  await renderer.mount({}, input);
  await Promise.all([
    renderer.updateParameters({
      "series.series.points": [[10, 2], [2, 5]],
      "series.series.name": "<Dados>",
      "series.series.dash": "dash",
      "axes.x.title": "Pressão",
      "axes.x.direction": "descending",
      "axes.x.scale": "log",
    }),
    renderer.updateParameters({ "series.series.color": "#FFFFFF" }),
  ]);

  const [, , data, layout] = plotly.calls.at(-1);
  assert.deepEqual(data[0], input.data[0]);
  assert.deepEqual(data[1].x, [10, 2]);
  assert.deepEqual(data[1].y, [2, 5]);
  assert.equal(data[1].name, "&lt;Dados&gt;");
  assert.deepEqual(data[1].line, { color: "#FFFFFF", dash: "dash", width: 3 });
  assert.deepEqual(layout.xaxis, { type: "log", title: { text: "Pressão" }, autorange: "reversed" });
  assert.deepEqual(input.data[1].x, [0, 1]);
  assert.equal(input.layout.xaxis.type, "linear");
});

test("rejects invalid native updates before repainting and allows a subsequent valid edit", async () => {
  const plotly = createPlotly();
  const renderer = new PlotlyRenderer(plotly);
  await renderer.mount({}, nativePayload());
  await assert.rejects(renderer.updateParameters({ "axes.x.scale": "log" }), /positive coordinates/);
  await assert.rejects(renderer.updateParameters({ "series.series.points": [[1, Infinity]] }), /Invalid Plotly parameter/);
  await assert.rejects(renderer.updateParameters({ "series.other.name": "Unknown" }), /Unknown Plotly parameter/);
  assert.equal(plotly.calls.length, 1);
  await renderer.updateParameters({ "series.series.name": "Dados" });
  assert.equal(plotly.calls[1][2][1].name, "Dados");
  assert.equal(plotly.calls[1][3].xaxis.type, "linear");
});

test("preserves LaTeX in edited titles and legend labels and keeps the axis style", async () => {
  const plotly = createPlotly();
  const renderer = new PlotlyRenderer(plotly);
  const input = nativePayload();
  input.layout.xaxis.title = { standoff: 12 };
  input.layout.xaxis.minor = { griddash: "dot" };
  const label = String.raw`$f'\;\text{(referência)}$`;
  const title = String.raw`$\begin{matrix}x & y\end{matrix}$`;

  await renderer.mount({}, input);
  await renderer.updateParameters({ "series.series.name": label, "axes.x.title": title });

  const [, , traces, layout] = plotly.calls.at(-1);
  assert.equal(traces[1].name, label);
  assert.deepEqual(layout.xaxis.title, { standoff: 12, text: title });
  assert.deepEqual(layout.xaxis.minor, { griddash: "dot" });
});

test("repositions the automatic legend after edits and honors a fixed corner", async () => {
  const plotly = createPlotly();
  const renderer = new PlotlyRenderer(plotly);
  const input = nativePayload();
  input.data.shift();
  input.layout.legend = { bgcolor: "white" };
  input.parametric.parameters["series.series.points"].value = [[1, 1], [1, 10], [10, 10]];
  input.parametric.parameters["legend.position"] = {
    type: "enum", value: "auto", options: ["auto", "top-left"],
  };
  input.parametric.bindings.push({
    parameter: "legend.position", target: { kind: "legend", id: "legend", field: "position" },
  });
  const anchors = () => {
    const legend = plotly.calls.at(-1)[3].legend;
    assert.equal(legend.bgcolor, "white");
    return [legend.xanchor, legend.yanchor];
  };

  await renderer.mount({}, input);
  assert.deepEqual(anchors(), ["right", "bottom"]);
  await renderer.updateParameters({ "axes.x.direction": "descending" });
  assert.deepEqual(anchors(), ["left", "bottom"]);
  await renderer.updateParameters({ "legend.position": "top-left" });
  await renderer.updateParameters({ "series.series.points": [[2, 9], [1, 3]] });
  assert.deepEqual(anchors(), ["left", "top"]);
});

test("updates axis grids independently and labels both bounds after changing data and scale", async () => {
  const plotly = createPlotly();
  const renderer = new PlotlyRenderer(plotly);
  const input = nativePayload();
  input.layout.yaxis.showgrid = true;
  input.parametric.bindings.find(binding => binding.parameter === "axes.x.direction").target.range = "data";
  const grid = {
    show_grid: { type: "boolean", value: true },
    grid_color: { type: "color", value: "#DADADA" },
    grid_opacity: { type: "number", value: 1 },
  };
  for (const [field, spec] of Object.entries(grid)) {
    const parameter = `axes.x.${field}`;
    input.parametric.parameters[parameter] = spec;
    input.parametric.bindings.push({ parameter, target: { kind: "axis", id: "x", field } });
  }

  await renderer.mount({}, input);
  let axis = plotly.calls.at(-1)[3].xaxis;
  assert.deepEqual(axis.range, [axis.tickvals[0], axis.tickvals.at(-1)]);
  await renderer.updateParameters({
    "series.series.points": [[1, 2], [100, 5]],
    "axes.x.scale": "log",
    "axes.x.direction": "descending",
    "axes.x.show_grid": false,
    "axes.x.grid_color": "#336699",
    "axes.x.grid_opacity": 0.5,
  });
  const layout = plotly.calls.at(-1)[3];
  axis = layout.xaxis;
  assert.deepEqual(axis.range, [Math.log10(axis.tickvals.at(-1)), Math.log10(axis.tickvals[0])]);
  assert.deepEqual(axis.range, [2, 0]);
  assert.equal(axis.showgrid, false);
  assert.equal(axis.minor.showgrid, false);
  assert.equal(axis.gridcolor, "rgba(51,102,153,0.5)");
  assert.equal(axis.minor.gridcolor, "rgba(51,102,153,0.3)");
  assert.equal(layout.yaxis.showgrid, true);
  await assert.rejects(renderer.updateParameters({ "axes.x.grid_opacity": 1.1 }), /Invalid Plotly parameter/);
  assert.equal(plotly.calls.length, 2);
});

test("rejects mixed contract variants and targets outside the native allowlist", async () => {
  const plotly = createPlotly();
  const renderer = new PlotlyRenderer(plotly);
  const mixed = nativePayload();
  mixed.parametric.document = parametricPayload.parametric.document;
  await assert.rejects(renderer.mount({}, mixed));
  const input = nativePayload();
  input.parametric.bindings[0].target.field = "constructor";
  await assert.rejects(renderer.mount({}, input), /Invalid or duplicate Plotly target/);
  assert.equal(plotly.calls.length, 0);
});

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

test("updates Plotly angles, colors and labels locally using SVG parameter rules", async () => {
  const plotly = createPlotly();
  const renderer = new PlotlyRenderer(plotly);
  const container = {};
  await renderer.mount(container, parametricPayload);

  await renderer.updateParameters({
    theta: 35,
    theta_advancing: 80,
    theta_receding: 20,
    "wetting.name": "Brine",
    "wetting.color": "#123456",
    "non_wetting.name": "Gas",
    "non_wetting.color": "#654321",
    "rock.name": "Sandstone",
  });

  const [, target, data, layout] = plotly.calls[1];
  assert.equal(target, container);
  assert.equal(data[1].fillcolor, "#123456");
  assert.equal(data[8].fillcolor, "#123456");
  assert.equal(data[0].fillcolor, "#654321");
  assert.equal(data[7].fillcolor, "#654321");
  assert.equal(layout.annotations[0].text, "Gas");
  assert.equal(layout.annotations[1].text, "Brine");
  assert.equal(layout.annotations[2].text, "θ = 35°");
  assert.equal(layout.annotations[3].text, "Sandstone");
  assert.equal(layout.annotations[4].text, "θᵣ = 20°");
  assert.equal(layout.annotations[5].text, "θₐ = 80°");
  assert.equal(data[2].x.length, 220);
  assert.equal(data[2].x[0], 6.15);
  assert.equal(data[2].x.at(-1), 8.45);
  assert.equal(data[9].x.length, 220);
  assert.ok(data[9].x.every(Number.isFinite));
  assert.ok(data[9].y.every(Number.isFinite));

  await renderer.updateParameters({ "wetting.color": "#ABCDEF" });
  const nextData = plotly.calls[2][2];
  const nextLayout = plotly.calls[2][3];
  assert.equal(nextData[2].x.length, 220);
  assert.equal(nextData[1].fillcolor, "#ABCDEF");
  assert.equal(nextLayout.annotations[2].text, "θ = 35°");
});

test("samples the interfacial arcs in the same direction as the Python v5 figure", async () => {
  // Arc commands evaluated from the Python payload at the reference angles.
  const sectorArc = command("A", ...[1.2, 1.2, 0, 0, 1, 6.998528, 11.848528].map(constant));
  const paths = [
    [3, "theta-sector", [command("M", ...point(6.15, 11)), command("L", ...point(7.35, 11)), sectorArc, command("Z")]],
    [4, "theta-sector-outline", [command("M", ...point(7.35, 11)), sectorArc]],
    [9, "triangle-meniscus", [
      command("M", ...point(7.128, 0.94)),
      command("A", ...[11.258831, 11.258831, 0, 0, 0, 4.214, 5.987196].map(constant)),
    ]],
    [10, "receding-angle-arc", [
      command("M", ...point(6.248, 0.94)),
      command("A", ...[0.88, 0.88, 0, 0, 0, 6.330449, 1.311904].map(constant)),
    ]],
    [11, "advancing-angle-arc", [
      command("M", ...point(5.858, 0.94)),
      command("A", ...[1.27, 1.27, 0, 0, 0, 6.7993, 2.166726].map(constant)),
    ]],
  ];
  const input = structuredClone(parametricPayload);
  input.parametric.document.bindings = paths.map(([, target, commands]) => ({
    target,
    attribute: "d",
    expression: { op: "path", commands },
  }));

  const plotly = createPlotly();
  const renderer = new PlotlyRenderer(plotly);
  await renderer.mount({}, input);
  await renderer.updateParameters({});

  const data = plotly.calls[1][2];
  for (const [trace, target] of paths) {
    for (const axis of ["x", "y"]) {
      const expected = Buffer.from(pythonFigure.data[trace][axis].bdata, "base64");
      assert.equal(data[trace][axis].length, expected.length / 8, target);
      for (const [index, value] of data[trace][axis].entries()) {
        // The SVG evaluator writes coordinates with six decimal places.
        const difference = Math.abs(value - expected.readDoubleLE(index * 8));
        assert.ok(difference < 1e-6, `${target}: ${axis}[${index}] differs by ${difference}`);
      }
    }
  }
});

test("enforces SVG angle constraints and safe Plotly colors before rendering", async () => {
  const plotly = createPlotly();
  const renderer = new PlotlyRenderer(plotly);
  await renderer.mount({}, parametricPayload);

  await assert.rejects(renderer.updateParameters({ theta: 80 }), /theta must be below theta_advancing/);
  await assert.rejects(
    renderer.updateParameters({ "wetting.color": "url(javascript:alert(1))" }),
    /Unsafe or unsupported Plotly paint value/,
  );
  assert.equal(plotly.calls.length, 1);
});

test("rejects parameter updates when only a static Plotly payload is mounted", async () => {
  const renderer = new PlotlyRenderer(createPlotly());
  await renderer.mount({}, payload);
  await assert.rejects(
    renderer.updateParameters({ theta: 35 }),
    /no parametric document/,
  );
});
