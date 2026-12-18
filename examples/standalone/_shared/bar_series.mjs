/** Extend a playground's native figure without changing the renderer API. */
const colors = ["#1F77B4", "#F28E2B", "#59A14F", "#B07AA1", "#E15759", "#76B7B2"];
export const maxBarSeries = 32;

export function addBarSeries(figure, values = {}) {
  const candidate = structuredClone(figure);
  const document = candidate.parametric;
  if (!document?.parameters || !Array.isArray(document.bindings)) {
    throw new Error("A figura deve fornecer parâmetros e bindings nativos.");
  }
  const bars = candidate.data.filter(trace => trace.type === "bar");
  if (!bars.length || bars.length >= maxBarSeries) {
    throw new Error(`O playground permite até ${maxBarSeries} séries de barras.`);
  }

  // Include every current GUI value: renderer.update() replaces the complete
  // figure and resets its old overrides. This preserves unsaved local edits.
  for (const [key, value] of Object.entries(values)) {
    if (!Object.hasOwn(document.parameters, key)) throw new Error(`Parâmetro desconhecido: ${key}`);
    document.parameters[key].value = structuredClone(value);
  }
  const source = bars[0];
  const fields = ["values", "labels", "name", "color"];
  const definitions = Object.fromEntries(fields.map(field => {
    const binding = document.bindings.find(item => item.target.kind === "series" &&
      item.target.id === source.uid && item.target.field === field);
    if (!binding) throw new Error("A série de referência deve expor valores, rótulos, nome e cor.");
    return [field, document.parameters[binding.parameter]];
  }));

  const ids = new Set(candidate.data.map(trace => trace.uid));
  let number = bars.length + 1;
  while (ids.has(`series_${number}`)) number++;
  const id = `series_${number}`;
  const name = `Série ${number}`;
  const color = colors[bars.length % colors.length];
  // Copy valid coordinates from the first series, including logarithmic or
  // bounded inputs. A scalar color also avoids carrying a per-bar palette.
  const initial = {
    values: definitions.values.value,
    labels: definitions.labels.value,
    name,
    color,
  };
  const trace = structuredClone(source);
  Object.assign(trace, { uid: id, name,
    x: trace.orientation === "h" ? [...initial.values] : [...initial.labels],
    y: trace.orientation === "h" ? [...initial.labels] : [...initial.values],
    marker: { ...trace.marker, color } });
  candidate.data.push(trace);
  for (const field of fields) {
    const key = `series.${id}.${field}`;
    document.parameters[key] = { ...structuredClone(definitions[field]), value: structuredClone(initial[field]) };
    document.bindings.push({ parameter: key, target: { kind: "series", id, field } });
  }
  return candidate;
}
