import { PlotlyRenderer, evaluateExpression, references } from "/typescript/index.js";
import { attachFieldFeedback, FieldValidationError, showFieldErrors, updateErrorMessage, validateDrawingValues } from "/shared/form_errors.mjs";

const form = document.querySelector("#parameters");
form.noValidate = true;
const controls = document.querySelector("#controls");
const status = document.querySelector("#status");
const resetButton = document.querySelector("#reset");
const pythonButton = document.querySelector("#generate-python");

let ready = false;
let busy = false;
let exampleConfig;
for (const control of form.querySelectorAll("input")) attachFieldFeedback(control);

function createView(container, plotly) {
  // Injete o Plotly.js da aplicação e use uma instância por figura.
  // mount() desenha o payload inicial e update() recebe uma nova figura do Python.
  const renderer = new PlotlyRenderer(plotly);
  const stage = container.parentElement;
  let mounted = false;
  let figureWidth;

  function fit() {
    if (figureWidth && stage.clientWidth) {
      // Ajuste a escala na página sem alterar o layout do payload.
      container.style.zoom = Math.min(1, stage.clientWidth / figureWidth);
    }
  }

  new ResizeObserver(fit).observe(stage);

  return {
    renderer,
    async show(payload) {
      if (mounted) {
        await renderer.update(payload);
      } else {
        await renderer.mount(container, payload);
        mounted = true;
      }
      figureWidth = payload.layout.width;
      fit();
    },
  };
}

// Os nomes dos campos são as chaves de payload.parametric.document.parameters.
// FormData retorna texto. Converta os ângulos para números e mantenha nomes e
// cores como strings. Chaves como "wetting.color" são literais.
function readParameters() {
  return Object.fromEntries(Array.from(form.querySelectorAll("input[name]"), control => [
    control.name, control.type === "number" ? control.valueAsNumber : control.value,
  ]));
}

// A atualização local usa chaves planas. A geração pelo Python recebe a
// configuração de Wettability, com os grupos rock, fluids e angles.
function toConfig(parameters) {
  return {
    rock: { name: parameters["rock.name"] },
    fluids: {
      wetting: { name: parameters["wetting.name"], color: parameters["wetting.color"] },
      non_wetting: { name: parameters["non_wetting.name"], color: parameters["non_wetting.color"] },
    },
    angles: {
      theta: parameters.theta,
      theta_receding: parameters.theta_receding,
      theta_advancing: parameters.theta_advancing,
    },
  };
}

async function requestJson(path, options) {
  const response = await fetch(path, options);
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error ?? `Erro HTTP ${response.status}`);
  return payload;
}

function requestFigure(path, config) {
  return requestJson(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(config),
  });
}

function setStatus(message, error = false) {
  status.dataset.error = String(error);
  if (status.textContent !== message) status.textContent = message;
}

async function run(pending, success, operation) {
  if (busy) return;
  busy = true;
  controls.disabled = true;
  resetButton.disabled = true;
  setStatus(pending);
  try {
    await operation();
    setStatus(success);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : String(error), true);
  } finally {
    busy = false;
    controls.disabled = !ready;
    resetButton.disabled = false;
  }
}

function start(plotly) {
  const localView = createView(document.querySelector("#local-plot"), plotly);
  const pythonView = createView(document.querySelector("#python-plot"), plotly);
  let latestEdit = 0;
  let localUpdates = Promise.resolve();
  let drawingDocument;

  function validParameters(reveal = false) {
    const parameters = readParameters();
    const errors = validateDrawingValues(drawingDocument, parameters, { evaluateExpression, references });
    showFieldErrors(form, errors, { reveal });
    if (errors.size) throw new FieldValidationError(errors);
    return parameters;
  }

  function restoreExample() {
    return run("Carregando as duas figuras…", "Exemplo carregado nas duas figuras.", async () => {
      latestEdit++;
      await localUpdates;
      exampleConfig ??= await requestJson("/api/example");
      // À esquerda, generate_parametric() entrega a figura e seus bindings.
      // À direita, generate() entrega apenas a figura de referência do Python.
      const [local, python] = await Promise.all([
        requestFigure("/api/plotly/parametric", exampleConfig),
        requestFigure("/api/plotly", exampleConfig),
      ]);
      await localView.show(local);
      await pythonView.show(python);
      drawingDocument = local.parametric.document;
      // Cada definição traz o valor inicial em .value. Use o atributo name do
      // input para ligar o controle à sua definição, inclusive se houver pontos.
      for (const [name, parameter] of Object.entries(local.parametric.document.parameters)) {
        form.elements.namedItem(name).value = parameter.value;
      }
      showFieldErrors(form, new Map());
      ready = true;
    });
  }

  form.addEventListener("input", () => {
    if (!ready || busy) return;
    const edit = ++latestEdit;
    let parameters;
    try { parameters = validParameters(); }
    catch (error) { setStatus(updateErrorMessage(error), true); return; }

    // Serializa os redesenhos e descarta edições já substituídas na fila.
    localUpdates = localUpdates.then(async () => {
      if (edit !== latestEdit) return;
      try {
        // O renderer valida os valores, avalia os bindings e aplica as mudanças
        // aos traces e às anotações com Plotly.react(), sem consultar o Python.
        await localView.renderer.updateParameters(parameters);
        if (edit === latestEdit && !busy) setStatus("Figura atualizada no navegador sem requisição.");
      } catch (error) {
        if (edit === latestEdit && !busy) {
          setStatus(updateErrorMessage(error), true);
        }
      }
    });
  });

  form.addEventListener("submit", event => event.preventDefault());
  pythonButton.addEventListener("click", () => {
    if (!ready || busy) return;
    let config;
    try { config = toConfig(validParameters(true)); }
    catch (error) { setStatus(updateErrorMessage(error), true); return; }
    void run("Gerando figura no Python…", "Figura do Python atualizada.", async () => {
      const payload = await requestFigure("/api/plotly", config);
      await pythonView.show(payload);
    });
  });

  resetButton.addEventListener("click", restoreExample);
  void restoreExample();
}

if (window.Plotly) {
  start(window.Plotly);
} else {
  setStatus("Falha ao carregar o Plotly.js. Recarregue a página.", true);
}
