# LineChart

`LineChart` é o gráfico genérico de uma ou mais séries em linha. Cada série
contém um identificador estável, nome na legenda, pares de pontos, cor e
padrão do traço. Os eixos têm configuração independente de título, escala,
direção e grade. O gráfico usa fundo branco, moldura nos quatro lados,
marcas voltadas para dentro e legenda com posição automática por padrão.

## Configuração e métodos de saída

O construtor recebe um `LineChartConfig`, que reúne e valida as séries e
os dois eixos. `LineSeries` representa uma série e `AxisSpec` configura um eixo.

```python
from lmmp_charts import AxisSpec, LineChart, LineChartConfig, LineSeries

model = LineChartConfig(
    series=(
        LineSeries("reference", r"$f(x)$", ((1, 2), (2, 4), (4, 8))),
        LineSeries("sample", "Medição", ((1, 2.1), (2, 3.8), (4, 8.2)),
                   color="#A2482C", dash="dash"),
    ),
    x_axis=AxisSpec(title=r"$x\,[\mathrm{s}]$", show_grid=True),
    y_axis=AxisSpec(title=r"$y\,[\mathrm{Pa}]$", grid_color="#E8E8E8", grid_opacity=0.6),
)
chart = LineChart(model)

figure_data = chart.generate()                 # data, layout e config
interactive_data = chart.generate_parametric() # figura e parâmetros editáveis
figure = chart.to_figure()                    # objeto Plotly Python
```

Esses três métodos também existem no [InterfacialChart](interfacial_chart.md)
e nos [presets PcChart e KRelChart](saturation_charts.md). Os construtores
atendem às necessidades de cada gráfico. O `InterfacialChart` recebe um modelo
físico `Wettability`. Os presets recebem dados e opções diretamente e montam
internamente sua configuração de `LineChart`.

O modelo genérico pode ser carregado de um dicionário com
`LineChartConfig.from_dict(config)` ou de um JSON com
`LineChartConfig.from_json_file(path)`. Séries e eixos aninhados são convertidos
nos modelos correspondentes. O gráfico expõe a configuração em `chart.model`.
Veja o [JSON do exemplo](../../examples/standalone/line_chart_playground/example.json).

## Séries, eixos e legenda

Os pontos são pares numéricos finitos `(x, y)`, desenhados na ordem recebida.
O modelo aceita de 1 a 32 séries, cada uma com 1 a 10.000 pontos. Os IDs devem
ser únicos e permanecem os mesmos quando o nome na legenda muda.

`dash` usa a nomenclatura do Plotly e tem `solid` como padrão:

| Valor | Aparência |
|---|---|
| `solid` | Linha contínua |
| `dot` | Pontilhado |
| `dash` | Tracejado |
| `longdash` | Tracejado longo |
| `dashdot` | Traço e ponto |
| `longdashdot` | Traço longo e ponto |

Cada `AxisSpec` aceita `scale="linear"` ou `"log"` e
`direction="ascending"` ou `"descending"`. Uma escala logarítmica requer
coordenadas positivas naquele eixo. O primeiro e o último valores marcados
coincidem com os limites calculados do gráfico.

`show_grid` é booleano. `grid_color` recebe uma cor em `#RRGGBB` e
`grid_opacity` vai de `0` a `1`. As grades são configuradas por eixo.
`bounds=(min, max)` fixa os limites e restringe os pontos ao intervalo
inclusivo. Nesse caso, escala e direção desse eixo não são expostas para
edição local. Os limites são definidos no Python.

`legend_position="auto"` escolhe o canto estimado como o de menor sobreposição
com as curvas, considerando as escalas e direções dos eixos. Para fixar a
legenda, use `top-right`, `top-left`, `bottom-right` ou `bottom-left`.

Títulos e nomes na legenda aceitam LaTeX entre `$`, por exemplo
`r"$P_c\,[\mathrm{kPa}]$"`. No JSON, escape as barras invertidas, como
`"$P_c\\,[\\mathrm{kPa}]$"`. A aplicação deve carregar MathJax antes de
montar a figura para renderizar as fórmulas.

## Parâmetros para a interface TypeScript

`generate_parametric()` acrescenta `parametric.parameters` e
`parametric.bindings`, no formato `lmmp-parametric-plotly/1.0.0`. Cada
definição contém seu tipo e valor inicial. As opções enumeradas trazem
`options`, e os pontos podem trazer `bounds`. Os bindings identificam a
série ou o eixo que recebe cada valor.

Essa é a estrutura da família `axisChart`, compartilhada com os presets
`PcChart` e `KRelChart`. Já a família `drawingChart` usa
`parametric.document` para descrever os detalhes específicos de seu desenho,
como faz o `InterfacialChart`. As categorias não exigem um novo campo no
payload. O renderer reconhece cada variante pela estrutura de `parametric`.

| Chave para `updateParameters()` | Valor |
|---|---|
| `series.<id>.points` | Lista de pares numéricos X/Y |
| `series.<id>.name` | Nome na legenda, com suporte a LaTeX |
| `series.<id>.color` | Cor em `#RRGGBB` |
| `series.<id>.dash` | Um dos seis padrões de traço |
| `axes.x.title`, `axes.y.title` | Título do eixo |
| `axes.x.scale`, `axes.y.scale` | `linear` ou `log`, em eixos sem limites fixos |
| `axes.x.direction`, `axes.y.direction` | `ascending` ou `descending`, em eixos sem limites fixos |
| `axes.x.show_grid`, `axes.y.show_grid` | Booleano para exibir a grade |
| `axes.x.grid_color`, `axes.y.grid_color` | Cor da grade em `#RRGGBB` |
| `axes.x.grid_opacity`, `axes.y.grid_opacity` | Opacidade de `0` a `1` |
| `legend.position` | `auto` ou um dos quatro cantos |

`<id>` é o identificador definido no Python, como `reference` no exemplo
acima. Use as chaves efetivamente presentes no contrato para montar os inputs.
Os presets expõem um subconjunto dessas opções.

```ts
import { PlotlyRenderer, type PlotlyFigurePayload } from "@lmmp/charts";

// A aplicação fornece plotlyJs e um elemento container.
const response = await fetch("/api/line/parametric");
if (!response.ok) throw new Error(`Falha ao carregar o gráfico: ${response.status}`);
const figure: PlotlyFigurePayload = await response.json();
const renderer = new PlotlyRenderer(plotlyJs);
await renderer.mount(container, figure);

const document = figure.parametric;
if (!document || !("parameters" in document)) {
  throw new Error("O gráfico deve fornecer bindings nativos Plotly.");
}

// O name do input deve ser a chave completa, incluindo o ID da série.
const colorInput = container.ownerDocument.querySelector<HTMLInputElement>(
  '[name="series.reference.color"]',
);
if (!colorInput) throw new Error("Campo de cor não encontrado.");
colorInput.value = String(document.parameters["series.reference.color"]!.value);

// Serializa as atualizações e mantém a última figura válida se a edição falhar.
let queue = Promise.resolve();
colorInput.addEventListener("input", () => {
  const color = colorInput.value;
  queue = queue.then(async () => {
    await renderer.updateParameters({ "series.reference.color": color });
  }).catch(error => console.error("Não foi possível aplicar a cor.", error));
});
```

O formulário deve conter um `input type="color"` com esse `name`.
Depois da carga inicial, o evento `input` atualiza a figura com `Plotly.react()`
sem botão ou nova requisição. Aguarde cada atualização antes da próxima.
O [código compartilhado dos playgrounds](../../examples/standalone/_shared/line_chart.js)
mostra a criação de controles para todos os tipos, a conversão dos pontos
e a fila que prioriza a edição mais recente.

O conjunto de séries é definido pelo documento inicial. Para acrescentar ou
remover séries inteiras, gere outra figura e passe-a a `renderer.update()`.
O contrato atual recebe pontos, sem amostragem de equações ou interpolação spline.

## Exportação e playground

```python
figure = chart.to_figure()
figure.write_image("line_chart.png")
figure.write_image("line_chart.svg")
```

As imagens são estáticas e requerem Kaleido e um navegador compatível.
O SVG paramétrico para `SvgRenderer` está implementado para o
`InterfacialChart`. As séries em linha usam o contrato paramétrico Plotly
para atualização local.

O [exemplo Python](../../examples/standalone/line_chart_playground/backend.py)
gera JSON paramétrico, PNG e SVG. O [playground](../../examples/standalone/line_chart_playground/README.md)
permite editar as séries e os eixos no navegador.
