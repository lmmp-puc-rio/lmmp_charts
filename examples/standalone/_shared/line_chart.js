import { PlotlyRenderer } from "/typescript/index.js";

const form = document.querySelector("#parameters");
const status = document.querySelector("#status");
const pages = {
  line: { title: "Playground de séries em linha", ready: "Edite as séries e os eixos para atualizar a figura." },
  pc: { title: "Pressão capilar", ready: "Edite os pontos, o nome, a cor ou o traço da série de pressão capilar." },
  krel: { title: "Permeabilidade relativa", ready: "Edite as séries ou a fase do eixo de saturação." },
};
const page = document.body.dataset.chart;
const chartType = Object.hasOwn(pages, page) ? page : "line";
document.querySelector("h1").textContent = pages[chartType].title;
document.title = `${pages[chartType].title} | LMMP Charts`;
document.querySelector("#latex-hint").hidden = chartType !== "line";
const labels = {
  name: "Nome na legenda", color: "Cor", dash: "Estilo do traço",
  points: "Pontos (um par X, Y por linha)", title: "Título", scale: "Escala", direction: "Direção",
  position: "Posição da legenda",
  show_grid: "Exibir grade", grid_color: "Cor da grade", grid_opacity: "Opacidade da grade (0 a 1)",
};
const optionLabels = {
  linear: "Linear", log: "Logarítmica", ascending: "Ascendente", descending: "Descendente",
  solid: "Contínuo", dot: "Pontilhado", dash: "Tracejado", longdash: "Tracejado longo",
  dashdot: "Traço e ponto", longdashdot: "Traço longo e ponto",
  auto: "Automática",
  "top-right": "Superior direito", "top-left": "Superior esquerdo",
  "bottom-right": "Inferior direito", "bottom-left": "Inferior esquerdo",
};

function setStatus(message, error = false) {
  status.dataset.error = String(error);
  if (status.textContent !== message) status.textContent = message;
}

function createInput(key, spec, field) {
  const tag = spec.type === "points" ? "textarea" : spec.type === "enum" ? "select" : "input";
  const control = document.createElement(tag);
  control.name = key;
  if (tag === "input") {
    const inputTypes = { boolean: "checkbox", number: "number", color: "color", string: "text" };
    control.type = inputTypes[spec.type];
  }
  if (tag === "textarea") control.rows = 5;
  if (tag === "select") {
    for (const option of spec.options) control.add(new Option(optionLabels[option] ?? option, option));
  }
  if (spec.type === "boolean") {
    control.checked = spec.value;
  } else {
    control.value = spec.type === "points" ? spec.value.map(pair => pair.join(", ")).join("\n") : spec.value;
  }
  if (spec.type === "number") {
    control.min = "0";
    control.max = "1";
    control.step = "0.01";
  }
  const label = document.createElement("label");
  if (spec.type === "boolean") label.className = "checkbox-field";
  label.append(key === "phase" ? "Fase no eixo de saturação" : labels[field], control);
  return label;
}

function readPoints(text) {
  return text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
    const values = line.split(",").map(value => value.trim());
    if (values.length !== 2 || values.some(value => !value || !Number.isFinite(Number(value)))) {
      throw new Error("Informe um par X, Y por linha, com ponto para decimais.");
    }
    return values.map(Number);
  });
}

function readInput(control, spec) {
  switch (spec.type) {
    case "points": return readPoints(control.value);
    case "boolean": return control.checked;
    case "number": return control.valueAsNumber;
    default: return control.value;
  }
}

async function start() {
  const response = await fetch(`/api/${chartType}/parametric`);
  if (!response.ok) throw new Error(`Falha ao carregar a figura (HTTP ${response.status}).`);
  const figure = await response.json();
  await window.MathJax?.startup?.promise;
  const renderer = new PlotlyRenderer(window.Plotly);
  await renderer.mount(document.querySelector("#plot"), figure);

  // O contrato dá os tipos e valores iniciais. O name do campo é a mesma
  // chave aceita por updateParameters(). Os bindings agrupam os controles.
  const { parameters, bindings } = figure.parametric;
  const groups = new Map();
  for (const { parameter, target } of bindings) {
    const key = `${target.kind}.${target.id}`;
    if (!groups.has(key)) {
      const group = document.createElement("fieldset");
      const legend = document.createElement("legend");
      const groupName = { axis: `Eixo ${target.id.toUpperCase()}`, legend: "Legenda", series: `Série ${groups.size + 1}` };
      legend.textContent = groupName[target.kind];
      group.append(legend);
      groups.set(key, group);
      form.append(group);
    }
    groups.get(key).append(createInput(parameter, parameters[parameter], target.field));
  }

  let latest = 0;
  let queue = Promise.resolve();
  form.addEventListener("submit", event => event.preventDefault());
  form.addEventListener("input", () => {
    const edit = ++latest;
    queue = queue.then(async () => {
      if (edit !== latest) return;
      try {
        const updates = Object.fromEntries(Array.from(form.querySelectorAll("[name]"), control => [
          control.name, readInput(control, parameters[control.name]),
        ]));
        await renderer.updateParameters(updates);
        if (edit === latest) setStatus("Figura atualizada no navegador.");
      } catch (error) {
        if (edit === latest) setStatus(error.message, true);
      }
    });
  });
  setStatus(pages[chartType].ready);
}

start().catch(error => setStatus(error.message, true));
