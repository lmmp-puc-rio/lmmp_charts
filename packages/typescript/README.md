# @lmmp/charts — TypeScript

Módulo genérico independente de React para aplicações LMMP. Inclui:

1. `validateParametricDocument` e `evaluateBindings`: validam o contrato `lmmp-parametric-svg` e calculam atualizações (`patches`) de atributos SVG.
2. `SvgRenderer`: constrói SVG seguro a partir de uma allowlist e aplica os bindings calculados por `parametric/expressions` e `parametric/svg`.
3. `PlotlyRenderer`: recebe payloads `{ data, layout, config }` produzidos por `InterfacialChart.generate()` ou payloads paramétricos de `generate_parametric()`. No modo paramétrico, `updateParameters()` recalcula localmente geometria, cores e rótulos usando os bindings enviados pelo backend.

O SVG do contrato é texto de transporte não confiável: não o insira diretamente no DOM. `SvgRenderer.mount(container, input)` usa `DOMParser` apenas para analisar o XML, cria novos nós SVG validados e nunca usa `innerHTML`. `update(overrides)` avalia e valida todos os patches antes de atualizar o DOM; valores `textContent` são aplicados como texto. O componente React ainda não está implementado; consulte `../../docs/specifications/parametric_svg.md` para a allowlist suportada e os limites.

O pacote não inclui Plotly.js: a aplicação injeta uma instância compatível. O
renderer usa `newPlot`, `react` e `purge`. Payloads gerados pelo Plotly.py 6
podem incluir arrays numéricos codificados como `{ bdata, dtype }`; use uma
versão do Plotly.js compatível com essa serialização. Os bindings locais
reaproveitam o contrato de expressões SVG, com um mapeamento allowlisted para
os traces Plotly do `InterfacialChart`.

## Desenvolvimento

```bash
npm install
npm run build
npm test
```

## SVG paramétrico

```ts
import { SvgRenderer } from "@lmmp/charts";
const renderer = new SvgRenderer();
renderer.mount(document.querySelector("#chart")!, svgContractJson);
renderer.update({ theta: 35 });
renderer.destroy();
```

## Plotly paramétrico

Os guias de [InterfacialChart](../../docs/guidelines/interfacial_chart.md),
[LineChart](../../docs/guidelines/line_chart.md) e
[PcChart e KRelChart](../../docs/guidelines/saturation_charts.md)
listam os nomes e os tipos dos parâmetros para conectar aos inputs da aplicação.

[BarChart](../../docs/guidelines/bar_chart.md) e [HistChart](../../docs/guidelines/hist_chart.md)
também usam os bindings nativos: valores, categorias, cores únicas ou por
barra, agrupamento, espaçamentos e orientação no BarChart. No HistChart,
apenas cores, legendas, títulos e a seleção entre média e mediana calculadas
pelo Python são editáveis. Esses gráficos ficam em `parametric.parameters` e `parametric.bindings`,
sem `.document`. O navegador não recebe as amostras individuais do histograma.

```ts
import { PlotlyRenderer } from "@lmmp/charts";

const renderer = new PlotlyRenderer(plotlyJs);
const response = await fetch("/api/interfacial-chart");
if (!response.ok) throw new Error(`Chart request failed: ${response.status}`);
const payload = await response.json();
const container = document.getElementById("chart");
if (!container) throw new Error("Chart container was not found");
await renderer.mount(container, payload);
await renderer.updateParameters({ theta: 35 });
```
