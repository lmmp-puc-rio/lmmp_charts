/** Field feedback for playgrounds. Renderers remain the final validators. */
const colorPattern = /^#[0-9a-f]{6}$/i;
const finite = value => typeof value === "number" && Number.isFinite(value);
const feedback = new WeakMap();
let nextField = 0;

export class FieldValidationError extends Error {
  constructor(errors) {
    super(`Corrija ${errors.size === 1 ? "o campo destacado" : `os ${errors.size} campos destacados`}. A última figura válida foi mantida.`);
    this.errors = errors;
  }
}

function collector() {
  const errors = new Map();
  const messages = new Map();
  return {
    errors,
    add(key, message) {
      if (!key) return;
      const items = messages.get(key) ?? [];
      if (items.includes(message)) return;
      if (items.length < 3) items.push(message);
      else if (items.length === 3) items.push("Revise também as demais entradas deste campo.");
      messages.set(key, items);
      errors.set(key, items.join(" "));
    },
  };
}

/** Check types/bounds from the contract and relationships between bound fields. */
export function validateNativeValues(document, values, layout = {}, traces = []) {
  const { errors, add } = collector();
  const bySeries = new Map();
  const axes = new Map();
  const nameParameters = new Set(document.bindings.filter(binding => binding.target.field === "name").map(binding => binding.parameter));
  for (const { parameter, target } of document.bindings) {
    if (target.kind === "series") {
      if (!bySeries.has(target.id)) bySeries.set(target.id, {});
      bySeries.get(target.id)[target.field] = parameter;
    }
    if (target.kind === "axis" && target.field === "scale") axes.set(target.id, parameter);
  }
  for (const [key, spec] of Object.entries(document.parameters)) {
    if (!Object.hasOwn(values, key)) continue; // A parse error is reported by the caller.
    const value = values[key];
    if (spec.type === "number" || spec.type === "coordinate") {
      if (!finite(value)) add(key, "Informe um número finito.");
      else if (spec.type === "number" && (value < 0 || value > 1)) add(key, "Informe um valor entre 0 e 1.");
    } else if (["numbers", "labels", "points", "colors"].includes(spec.type)) {
      if (spec.type === "colors" && typeof value === "string") {
        if (!colorPattern.test(value)) add(key, "Use uma cor no formato #RRGGBB, por exemplo #1F77B4.");
        continue;
      }
      if (!Array.isArray(value) || !value.length) {
        add(key, spec.type === "points" ? "Informe ao menos um par X, Y." :
          spec.type === "labels" ? "Informe ao menos uma categoria ou posição X." :
          spec.type === "colors" ? "Informe uma cor #RRGGBB ou uma cor por barra." : "Informe ao menos um número.");
        continue;
      }
      const isEdges = document.bindings.some(binding => binding.parameter === key && binding.target.field === "bin_edges");
      if (value.length > (isEdges ? 10_001 : 10_000)) add(key, `O limite deste campo é ${isEdges ? "10.001" : "10.000"} entradas.`);
      if (spec.type === "points") {
        value.forEach((point, index) => {
          if (!Array.isArray(point) || point.length !== 2 || !point.every(finite)) {
            add(key, `Linha ${index + 1}: informe um par X, Y com números finitos.`);
          } else {
            for (const [axis, limits] of Object.entries(spec.bounds ?? {})) {
              const coordinate = point[axis === "x" ? 0 : 1];
              if (coordinate < limits[0] || coordinate > limits[1]) add(key, `Linha ${index + 1}: ${axis.toUpperCase()} deve estar entre ${limits[0]} e ${limits[1]}.`);
            }
          }
        });
      } else if (spec.type === "colors") {
        const index = value.findIndex(item => typeof item !== "string" || !colorPattern.test(item));
        if (index >= 0) add(key, `Cor ${index + 1}: use #RRGGBB, por exemplo #1F77B4.`);
      } else {
        const numeric = spec.type === "numbers" || typeof spec.value[0] === "number";
        const index = value.findIndex(item => numeric ? !finite(item) : typeof item !== "string" || !item.trim() || item.length > 200);
        if (index >= 0) add(key, `Entrada ${index + 1}: ${numeric ? "informe um número finito" : "use um rótulo de 1 a 200 caracteres"}.`);
        if (spec.type === "labels" && new Set(value).size !== value.length) add(key, "Categorias ou posições X não podem se repetir dentro da série.");
        if (numeric && value.some(item => finite(item) && (item < (spec.min ?? -Infinity) || item > (spec.max ?? Infinity)))) {
          add(key, spec.min !== undefined && spec.max !== undefined ? `Cada valor deve estar entre ${spec.min} e ${spec.max}.` :
            spec.min !== undefined ? `Cada valor deve ser maior ou igual a ${spec.min}.` : `Cada valor deve ser menor ou igual a ${spec.max}.`);
        }
      }
    } else if (spec.type === "enum") {
      if (!spec.options.includes(value)) add(key, "Selecione uma opção válida.");
    } else if (spec.type === "color") {
      if (!colorPattern.test(value)) add(key, "Use uma cor no formato #RRGGBB.");
    } else if (spec.type === "string") {
      if (typeof value !== "string" || [...value].length > 200) add(key, "Use até 200 caracteres.");
      else if (spec.format === "label-token" && (value !== value.trim() || [...value].length > 32 || !/^[\p{L}\p{N}]+(?:[ -][\p{L}\p{N}]+)*$/u.test(value))) {
        add(key, "Informe uma fase com até 32 letras ou números, usando espaços ou hífens entre palavras.");
      } else if (nameParameters.has(key) && !value.trim()) add(key, "Informe o nome da legenda.");
    }
  }

  for (const [id, fields] of bySeries) {
    const trace = traces.find(item => item.uid === id);
    const heights = values[fields.values] ?? (trace?.type === "bar" ? trace[trace.orientation === "h" ? "x" : "y"] : undefined);
    const labels = values[fields.labels];
    const colors = values[fields.color];
    const edges = values[fields.bin_edges];
    if (Array.isArray(heights) && Array.isArray(labels) && heights.length !== labels.length) {
      const message = `Há ${heights.length} valores e ${labels.length} categorias/posições. As quantidades devem ser iguais.`;
      add(fields.values, message); add(fields.labels, message);
    }
    if (Array.isArray(heights) && Array.isArray(colors) && heights.length !== colors.length) {
      const message = `Há ${heights.length} barras e ${colors.length} cores. Use uma única cor ou uma cor por barra.`;
      add(fields.values, message); add(fields.color, message);
    }
    if (Array.isArray(edges)) {
      if (Array.isArray(heights) && edges.length !== heights.length + 1) {
        const message = `Para ${heights.length} contagens são necessários ${heights.length + 1} limites de bins; foram informados ${edges.length}.`;
        add(fields.values, message); add(fields.bin_edges, message);
      }
      const index = edges.findIndex((edge, index) => index > 0 && finite(edge) && finite(edges[index - 1]) && edge <= edges[index - 1]);
      if (index >= 0) add(fields.bin_edges, `O limite ${index + 1} (${edges[index]}) deve ser maior que o limite ${index} (${edges[index - 1]}). Não repita limites.`);
    }
    for (const dimension of ["x", "y"]) {
      const isBar = !!fields.values || trace?.type === "bar";
      if (isBar && dimension === "x") continue; // The category axis is always linear.
      const scaleKey = isBar ? (document.parameters["axes.y.scale"] ? "axes.y.scale" : undefined) : axes.get(dimension);
      const physicalAxis = isBar && trace?.orientation === "h" ? "x" : dimension;
      const scale = values[scaleKey] ?? layout[`${physicalAxis}axis`]?.type;
      if (scale !== "log") continue;
      const dataKey = fields.points ?? (dimension === "x" ? fields.labels ?? fields.bin_edges : fields.values);
      const data = values[dataKey];
      const coordinates = fields.points && Array.isArray(data) ? data.map(point => point?.[dimension === "x" ? 0 : 1]) : data;
      if (Array.isArray(coordinates) && coordinates.some(value => finite(value) && value <= 0)) {
        const message = `O eixo ${dimension.toUpperCase()} logarítmico exige valores maiores que zero.`;
        add(dataKey, message); add(scaleKey, message);
      }
    }
  }
  const modeKey = document.bindings.find(binding => binding.target.kind === "bars" && binding.target.field === "mode")?.parameter;
  const mode = values[modeKey] ?? layout.barmode;
  if (["stack", "relative"].includes(mode)) {
    const totals = new Map();
    for (const fields of bySeries.values()) {
      const heights = values[fields.values], labels = values[fields.labels];
      if (!Array.isArray(heights) || !Array.isArray(labels) || heights.length !== labels.length) continue;
      heights.forEach((value, index) => {
        if (!finite(value)) return;
        const key = JSON.stringify([labels[index], value >= 0]);
        const group = totals.get(key) ?? { total: 0, fields: [] };
        group.total += value;
        group.fields.push(fields.values);
        totals.set(key, group);
      });
    }
    for (const { total, fields } of totals.values()) {
      if (!finite(total) || fields.some(key => total < (document.parameters[key].min ?? -Infinity) || total > (document.parameters[key].max ?? Infinity))) {
        const message = "A soma das barras empilhadas ultrapassa os limites do eixo ou o intervalo numérico suportado.";
        fields.forEach(key => add(key, message));
        add(modeKey, message);
      }
    }
  }
  return errors;
}

const drawingMessages = {
  "theta must be positive": "O ângulo estático deve ser maior que 0°.",
  "theta must be below 90 degrees": "O ângulo estático deve ser menor que 90°.",
  "theta_receding must be below theta": "O ângulo de recuo deve ser menor que o ângulo estático.",
  "theta must be below theta_advancing": "O ângulo estático deve ser menor que o ângulo de avanço.",
  "theta_advancing must be below 90 degrees": "O ângulo de avanço deve ser menor que 90°.",
};

/** Evaluate the drawing's actual backend constraints instead of copying formulas. */
export function validateDrawingValues(document, values, { evaluateExpression, references }) {
  const { errors, add } = collector();
  const complete = Object.fromEntries(Object.entries(document.parameters).map(([key, spec]) => [key, spec.value]));
  Object.assign(complete, values);
  for (const [key, value] of Object.entries(values)) {
    const spec = document.parameters[key];
    if (!spec) continue;
    if (spec.type === "number") {
      if (!finite(value)) add(key, "Informe um número finito.");
      else if (value < (spec.min ?? -Infinity) || value > (spec.max ?? Infinity)) add(key, `Informe um valor entre ${spec.min} e ${spec.max}${spec.unit === "deg" ? "°" : ""}.`);
    } else if (typeof value !== "string" || !value.trim()) add(key, "Preencha este campo.");
    else if (value.length > 2000) add(key, "Use até 2.000 caracteres.");
    else if (key.endsWith(".color") && !colorPattern.test(value)) add(key, "Use uma cor no formato #RRGGBB.");
  }
  for (const constraint of document.constraints ?? []) {
    const keys = [...references(constraint.expression)];
    if (keys.some(key => errors.has(key))) continue;
    if (!evaluateExpression(constraint.expression, complete)) {
      const message = drawingMessages[constraint.message] ?? constraint.message;
      for (const key of keys) add(key, message);
    }
  }
  return errors;
}

export function attachFieldFeedback(control) {
  if (feedback.has(control)) return feedback.get(control);
  const span = control.ownerDocument.createElement("span");
  control.id ||= `chart-field-${++nextField}`;
  span.id = `${control.id}-error`;
  span.className = "field-error";
  span.hidden = true;
  span.setAttribute("aria-live", "polite");
  const describedBy = new Set((control.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean));
  describedBy.add(span.id);
  control.setAttribute("aria-describedby", [...describedBy].join(" "));
  control.after(span);
  feedback.set(control, span);
  return span;
}

export function showFieldErrors(root, errors, { reveal = false } = {}) {
  for (const control of root.querySelectorAll("input, select, textarea")) {
    const key = control.name || control.dataset.parameter || control.id;
    const message = errors.get(key) ?? "";
    const span = attachFieldFeedback(control);
    if (span.textContent !== message) span.textContent = message;
    span.hidden = !message;
    if (message) control.setAttribute("aria-invalid", "true");
    else control.removeAttribute("aria-invalid");
  }
  for (const panel of root.querySelectorAll("details.series-panel")) {
    const count = panel.querySelectorAll('[aria-invalid="true"]').length;
    panel.dataset.invalid = String(count > 0);
    let badge = panel.querySelector(".series-error-count");
    if (!badge) {
      badge = panel.ownerDocument.createElement("span");
      badge.className = "series-error-count";
      panel.querySelector("summary").append(badge);
    }
    badge.textContent = count ? `${count} ${count === 1 ? "erro" : "erros"}` : "";
    badge.hidden = !count;
    if (count && reveal) panel.open = true;
  }
}

export function updateErrorMessage(error) {
  if (error instanceof FieldValidationError) return error.message;
  if (/Stacked bar totals/.test(error.message)) return "A soma das barras empilhadas ultrapassa os limites do eixo ou produz um número inválido.";
  return "Não foi possível atualizar o gráfico. Revise os valores informados e tente novamente.";
}
