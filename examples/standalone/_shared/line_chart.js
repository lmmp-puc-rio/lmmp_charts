import { PlotlyRenderer } from "/typescript/index.js";
import { addBarSeries, maxBarSeries } from "/shared/bar_series.mjs";
import { attachFieldFeedback, FieldValidationError, showFieldErrors, updateErrorMessage, validateNativeValues } from "/shared/form_errors.mjs";

const form = document.querySelector("#parameters");
form.noValidate = true; // The shared spans report all fields together.
const status = document.querySelector("#status");
const pages = {
  line: { title: "Playground de séries em linha", ready: "Edite as séries e os eixos para atualizar a figura." },
  pc: { title: "Pressão capilar", ready: "Edite a série de pressão capilar ou a fase do eixo de saturação." },
  krel: { title: "Permeabilidade relativa", ready: "Edite as séries ou a fase do eixo de saturação." },
  bar: { title: "BarChart", ready: "Edite valores, categorias, cores e o modo de agrupamento das barras." },
  hist: { title: "HistChart", ready: "Escolha média ou mediana e ajuste cores, legendas e títulos." },
};
const page = document.body.dataset.chart;
const chartType = Object.hasOwn(pages, page) ? page : "line";
document.querySelector("h1").textContent = pages[chartType].title;
document.title = `${pages[chartType].title} | LMMP Charts`;
document.querySelector("#latex-hint").hidden = !["line", "bar", "hist"].includes(chartType);
const labels = {
  name: "Nome na legenda", color: "Cor", dash: "Estilo do traço",
  points: "Pontos (um par X, Y por linha)", title: "Título", scale: "Escala", direction: "Direção",
  position: "Posição da legenda",
  show_grid: "Exibir grade", grid_color: "Cor da grade", grid_opacity: "Opacidade da grade (0 a 1)",
  values: "Valores das barras (um por linha)", labels: "Categorias ou posições X (uma por linha)",
  mode: "Modo das barras", gap: "Espaçamento entre grupos (0 a 1)", group_gap: "Espaçamento dentro do grupo (0 a 1)",
  bin_edges: "Limites dos bins (N + 1 valores para N contagens)", x: "Média calculada no Python",
  orientation: "Orientação das barras",
};
const optionLabels = {
  linear: "Linear", log: "Logarítmica", ascending: "Ascendente", descending: "Descendente",
  solid: "Contínuo", dot: "Pontilhado", dash: "Tracejado", longdash: "Tracejado longo",
  dashdot: "Traço e ponto", longdashdot: "Traço longo e ponto",
  auto: "Automática",
  group: "Barras lado a lado", stack: "Barras empilhadas", relative: "Empilhadas por sinal",
  v: "Vertical", h: "Horizontal", mean: "Média", median: "Mediana",
  "top-right": "Superior direito", "top-left": "Superior esquerdo",
  "bottom-right": "Inferior direito", "bottom-left": "Inferior esquerdo",
};

function setStatus(message, error = false) {
  status.dataset.error = String(error);
  if (status.textContent !== message) status.textContent = message;
}

function createInput(key, spec, field) {
  const tag = ["points", "numbers", "labels", "colors"].includes(spec.type) ? "textarea" : spec.type === "enum" ? "select" : "input";
  const control = document.createElement(tag);
  control.name = key;
  if (tag === "input") {
    const inputTypes = { boolean: "checkbox", number: "number", coordinate: "number", color: "color", string: "text" };
    control.type = inputTypes[spec.type];
  }
  if (tag === "textarea") control.rows = 5;
  if (tag === "select") {
    for (const option of spec.options) control.add(new Option(optionLabels[option] ?? option, option));
  }
  if (spec.type === "boolean") {
    control.checked = spec.value;
  } else {
    control.value = spec.type === "points" ? spec.value.map(pair => pair.join(", ")).join("\n") :
      Array.isArray(spec.value) ? spec.value.join("\n") : spec.value;
  }
  if (spec.type === "number") {
    control.min = "0";
    control.max = "1";
    control.step = "0.01";
  }
  if (spec.type === "coordinate") control.step = "any";
  const label = document.createElement("label");
  if (spec.type === "boolean") label.className = "checkbox-field";
  const histogramLabels = {
    "histogram.statistic": "Linha exibida", "histogram.line_color": "Cor da linha",
    "histogram.line_dash": "Traço da linha", "histogram.mean_name": "Legenda da média",
    "histogram.median_name": "Legenda da mediana",
  };
  const caption = histogramLabels[key] ?? (key === "phase" ? "Fase no eixo de saturação" :
    spec.type === "colors" ? "Cor única ou cores por barra (#RRGGBB, uma por linha)" :
    chartType === "hist" && field === "values" ? "Contagens (uma por bin)" : labels[field]);
  label.append(caption, control);
  attachFieldFeedback(control);
  return label;
}

function readPoints(text) {
  return text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map((line, index) => {
    const values = line.split(",").map(value => value.trim());
    if (values.length !== 2 || values.some(value => !value || !Number.isFinite(Number(value)))) {
      throw new Error(`Linha ${index + 1}: informe um par X, Y com números finitos, usando ponto para decimais.`);
    }
    return values.map(Number);
  });
}

function readInput(control, spec) {
  // Preserve arrays in updateParameters(): the renderer validates matching
  // lengths before repainting. Histogram numbers are already aggregated;
  // this form never reconstructs samples or estimates their mean.
  switch (spec.type) {
    case "points": return readPoints(control.value);
    case "boolean": return control.checked;
    case "number": return control.valueAsNumber;
    case "coordinate": return control.valueAsNumber;
    case "numbers": {
      const tokens = control.value.trim().split(/[\s,;]+/).filter(Boolean);
      if (!tokens.length || tokens.some(token => !Number.isFinite(Number(token)))) {
        throw new Error("Informe números finitos, usando ponto para decimais.");
      }
      return tokens.map(Number);
    }
    case "labels": {
      const labels = control.value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      if (typeof spec.value[0] === "number") {
        if (labels.some(value => !Number.isFinite(Number(value)))) throw new Error("As posições X devem ser numéricas.");
        return labels.map(Number);
      }
      return labels;
    }
    case "colors": {
      const colors = control.value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      return colors.length === 1 ? colors[0] : colors;
    }
    default: return control.value;
  }
}

async function start() {
  const response = await fetch(`/api/${chartType}/parametric`);
  if (!response.ok) {
    const problem = await response.json();
    throw new Error(`Falha ao gerar a figura no Python: ${problem.error ?? `HTTP ${response.status}`}`);
  }
  let figure = await response.json();
  await window.MathJax?.startup?.promise;
  const renderer = new PlotlyRenderer(window.Plotly);
  await renderer.mount(document.querySelector("#plot"), figure);

  // O contrato dá os tipos e valores iniciais. O name do campo é a mesma
  // chave aceita por updateParameters(). Os bindings agrupam os controles.
  let { parameters, bindings } = figure.parametric;
  const groups = new Map();
  const seriesPanels = new Map();
  const renderedParameters = new Set();
  let seriesContainer, addButton;
  let addingSeries = false;
  if (chartType === "bar") {
    const section = document.createElement("section");
    section.className = "series-section";
    section.setAttribute("aria-label", "Séries de barras");
    const heading = document.createElement("h2");
    heading.textContent = "Séries";
    seriesContainer = document.createElement("div");
    addButton = document.createElement("button");
    addButton.type = "button";
    addButton.id = "add-series";
    addButton.textContent = "Adicionar série";
    section.append(heading, seriesContainer, addButton);
    form.append(section);
  }

  function appendControl({ parameter, target }) {
    if (renderedParameters.has(parameter)) return;
    renderedParameters.add(parameter);
    const key = chartType === "hist" && target.kind === "shape" ? "shape.statistic" : `${target.kind}.${target.id}`;
    if (!groups.has(key)) {
      if (seriesContainer && target.kind === "series") {
        const panel = document.createElement("details");
        panel.className = "series-panel";
        panel.dataset.seriesId = target.id;
        panel.open = seriesPanels.size === 0;
        const summary = document.createElement("summary");
        const title = document.createElement("span");
        const count = document.createElement("span");
        count.className = "series-count";
        summary.append(title, count);
        const fields = document.createElement("div");
        fields.className = "series-fields";
        panel.append(summary, fields);
        seriesContainer.append(panel);
        seriesPanels.set(target.id, { panel, title, count });
        groups.set(key, fields);
      } else {
        const group = document.createElement("fieldset");
        const legend = document.createElement("legend");
        const groupName = { axis: `Eixo ${target.id.toUpperCase()}`, legend: "Legenda", series: `Série ${target.id}`,
          bars: "Organização das barras", shape: "Marcador vertical" };
        if (chartType === "bar" && target.kind === "axis") groupName.axis = parameter.startsWith("axes.x.") ? "Eixo das categorias / posições" : "Eixo dos valores";
        if (chartType === "hist" && target.kind === "shape") groupName.shape = "Marcador estatístico";
        legend.textContent = groupName[target.kind];
        group.append(legend);
        groups.set(key, group);
        form.append(group);
      }
    }
    groups.get(key).append(createInput(parameter, parameters[parameter], target.field));
  }
  bindings.forEach(appendControl);

  function refreshSeriesPanels(values = {}) {
    for (const [id, { title, count }] of seriesPanels) {
      const fieldValue = field => {
        const binding = bindings.find(item => item.target.kind === "series" && item.target.id === id && item.target.field === field);
        return Object.hasOwn(values, binding.parameter) ? values[binding.parameter] : parameters[binding.parameter].value;
      };
      title.textContent = fieldValue("name");
      const length = fieldValue("values").length;
      count.textContent = `${length} ${length === 1 ? "barra" : "barras"}`;
    }
    if (addButton) addButton.disabled = addingSeries || seriesPanels.size >= maxBarSeries;
  }
  refreshSeriesPanels();

  function formValues(reveal = false) {
    const values = {}, parsingErrors = new Map();
    for (const control of form.querySelectorAll("[name]")) {
      try { values[control.name] = readInput(control, parameters[control.name]); }
      catch (error) { parsingErrors.set(control.name, error.message); }
    }
    const errors = validateNativeValues({ parameters, bindings }, values, figure.layout, figure.data);
    for (const [key, message] of parsingErrors) errors.set(key, message);
    showFieldErrors(form, errors, { reveal });
    if (errors.size) throw new FieldValidationError(errors);
    return values;
  }

  let latest = 0;
  let queue = Promise.resolve();
  form.addEventListener("submit", event => event.preventDefault());
  form.addEventListener("input", () => {
    const edit = ++latest;
    queue = queue.then(async () => {
      if (edit !== latest) return;
      try {
        const updates = formValues();
        await renderer.updateParameters(updates);
        refreshSeriesPanels(updates);
        if (edit === latest) setStatus("Figura atualizada no navegador.");
      } catch (error) {
        if (edit === latest) setStatus(updateErrorMessage(error), true);
      }
    });
  });
  addButton?.addEventListener("click", () => {
    if (addingSeries) return;
    addingSeries = true;
    addButton.disabled = true;
    const edit = ++latest;
    // Use the same queue as ordinary edits, so adding a series cannot race
    // with a pending repaint. Publish its controls only after validation.
    queue = queue.then(async () => {
      try {
        const candidate = addBarSeries(figure, formValues(true));
        await renderer.update(candidate);
        figure = candidate;
        ({ parameters, bindings } = figure.parametric);
        const id = figure.data.at(-1).uid;
        bindings.filter(binding => binding.target.kind === "series" && binding.target.id === id).forEach(appendControl);
        refreshSeriesPanels();
        seriesPanels.get(id).panel.open = true;
        groups.get(`series.${id}`).querySelector('[name$=".name"]').focus({ preventScroll: true });
        if (edit === latest) setStatus("Série adicionada no navegador. Edite seus dados no painel.");
      } catch (error) {
        if (edit === latest) setStatus(updateErrorMessage(error), true);
      } finally {
        addingSeries = false;
        addButton.disabled = seriesPanels.size >= maxBarSeries;
      }
    });
  });
  setStatus(pages[chartType].ready);
}

start().catch(error => setStatus(error.message, true));
