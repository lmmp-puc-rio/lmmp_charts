// Keep the data-based endpoint ticks aligned with the Python Plotly builder.
function tickCoordinates(low: number, high: number, logarithmic: boolean): number[] {
  if (low === high) {
    const padding = logarithmic || low === 0 ? 0.5 : Math.max(Math.abs(low) * 0.05, Number.MIN_VALUE);
    if (Number.isFinite(low - padding)) low -= padding;
    if (Number.isFinite(high + padding)) high += padding;
  }
  const nominal = high / 5 - low / 5;
  if (!(nominal > 0) || !Number.isFinite(nominal)) return [low, high];
  const power = 10 ** Math.floor(Math.log10(nominal));
  if (power === 0) return [low, high];
  const factor = [1, 2, 2.5, 5].find(candidate => candidate * power >= nominal) ?? 10;
  const step = logarithmic && high - low >= 1 ? Math.max(1, factor * power) : factor * power;
  if (![step, low / step, high / step].every(Number.isFinite)) return [low, high];
  const first = Math.floor(low / step);
  const last = Math.ceil(high / step);
  if (first >= last) return [low, high];

  const ticks = Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(15)));
  ticks[0] = Number.isFinite(ticks[0]) ? Math.min(low, ticks[0]!) : low;
  ticks[ticks.length - 1] = Number.isFinite(ticks.at(-1)) ? Math.max(high, ticks.at(-1)!) : high;
  return ticks;
}

function logTicks(low: number, high: number): number[] {
  const start = Math.log10(low);
  const end = Math.log10(high);
  const span = end - start;
  if (span > 0 && span < 0.25) return tickCoordinates(low, high, false).filter(tick => tick > 0);
  let coordinates = tickCoordinates(start, end, true);
  if (span >= 0.25 && span < 1) {
    const firstDecade = Math.floor(start);
    const candidates = Array.from({ length: Math.ceil(end) - firstDecade + 1 }, (_, index) =>
      [1, 2, 5].map(factor => firstDecade + index + Math.log10(factor)),
    ).flat();
    const first = candidates.filter(tick => tick <= start).at(-1)!;
    const last = candidates.find(tick => tick >= end)!;
    coordinates = candidates.filter(tick => tick >= first && tick <= last);
  }
  return coordinates.map(tick => Number((10 ** tick).toPrecision(15)))
    .filter(value => Number.isFinite(value) && value > 0);
}

export function dataAxisTicks(low: number, high: number, logarithmic: boolean, descending: boolean) {
  let values = logarithmic ? logTicks(low, high) : tickCoordinates(low, high, false);
  if (logarithmic) {
    if (!values.length || values[0]! > low) values.unshift(low);
    if (values.at(-1)! < high) values.push(high);
  }
  values = [...new Set(values)].sort((a, b) => a - b);
  const range = [values[0]!, values.at(-1)!].map(value => logarithmic ? Math.log10(value) : value);
  if (descending) range.reverse();
  return { autorange: false, range, tickmode: "array", tickvals: values };
}

export function gridColor(color: string, opacity: number): string {
  const colors = [1, 3, 5].map(index => Number.parseInt(color.slice(index, index + 2), 16));
  return `rgba(${colors.join(",")},${Number(opacity.toFixed(6))})`;
}
