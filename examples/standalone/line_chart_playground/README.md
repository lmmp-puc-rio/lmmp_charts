# Playground de LineChart

Compile o TypeScript e inicie o servidor local a partir da raiz do repositório.

```sh
npm --prefix packages/typescript install
npm --prefix packages/typescript run build
uv run --with ./packages/python python examples/standalone/server.py --port 8768
```

Abra [http://127.0.0.1:8768/line](http://127.0.0.1:8768/line). O navegador
recebe uma figura inicial do Python e usa `parametric.parameters` para criar
os controles. As edições automáticas chamam `PlotlyRenderer.updateParameters()`.

- Para mudar os pontos, informe um par `X, Y` por linha. Use ponto para decimais.
- Edite o nome na legenda, a cor ou o estilo de cada série.
- Altere o título, a escala e a direção de cada eixo. Os pontos de um eixo logarítmico precisam ter coordenadas positivas nesse eixo.
- Use **Exibir grade**, **Cor da grade** e **Opacidade da grade** para ajustar cada eixo separadamente. A opacidade vai de `0` (transparente) a `1` (opaca).
- Na posição **Automática**, a legenda escolhe o canto que cobre menos curvas. Você também pode fixar qualquer um dos quatro cantos.

O exemplo começa com ambos os eixos lineares. Para experimentar um gráfico
log–log, selecione **Logarítmica** nos dois eixos. O estilo padrão usa fundo
branco, uma moldura fina nos quatro lados, marcas voltadas para dentro e
grades principal e secundária em cinza claro.

Na escala calculada a partir das séries, o primeiro e o último valores
marcados coincidem com os limites do eixo. Isso também vale para eixos
logarítmicos e descendentes.

## Estilo do traço no JSON

`dash` é a propriedade do Plotly que determina o padrão visual da linha. O
valor padrão é `solid`. O [exemplo carregado pelo servidor](example.json)
declara `solid` na primeira série e `dash` na segunda. Escolha um valor por
série. O trecho abaixo usa JSONC para exibir as opções comentadas.

```jsonc
{
  "id": "reference",
  "name": "Série de referência",
  "points": [[0.15, 18], [0.3, 12]],
  "color": "#2056A4",
  "dash": "solid" // Linha contínua
  // Alternativas para dash:
  // "dot"         Pontilhado
  // "dash"        Tracejado
  // "longdash"    Tracejado longo
  // "dashdot"     Traço e ponto
  // "longdashdot" Traço longo e ponto
}
```

## LaTeX nos títulos e na legenda

Digite a fórmula inteira entre `$` em um título de eixo ou no nome de uma
série. Para colocar texto ao lado da fórmula no mesmo campo, use `\text{…}`
dentro desses delimitadores. Campos com texto comum continuam disponíveis.

```text
$\dot{\gamma}\;(\mathrm{s}^{-1})$
$\eta\;\text{(cP)}$
$\eta\;\text{– 5000 PPM – }80^{\circ}\mathrm{C}$
```

No JSON, escape as barras como em `"$\\eta$"`. O playground carrega o
MathJax `tex-svg.js` local instalado com `npm install`. Para integrar o renderer
em outra aplicação, carregue o MathJax antes de desenhar a figura Plotly.
[Plotly.js e LaTeX](https://plotly.com/javascript/LaTeX/)

## Gerar o gráfico na API Python

O [guia do LineChart](../../../docs/guidelines/line_chart.md) explica a
configuração, os métodos de saída comuns aos gráficos e a ligação dos
parâmetros aos inputs da interface.

```python
from lmmp_charts import AxisSpec, LineChart, LineChartConfig, LineSeries

chart = LineChart(LineChartConfig(
    series=(LineSeries("pc", "Pressão capilar", ((0.2, 12), (0.4, 8))),),
    x_axis=AxisSpec(title="Saturação"),
    y_axis=AxisSpec(title="Pressão (kPa)", scale="log"),
))
payload = chart.generate_parametric()
```

`generate()` entrega a figura inicial `{ data, layout, config }`.
`generate_parametric()` acrescenta as definições para edição local. O exemplo
[example.json](example.json) também pode ser carregado com
`LineChartConfig.from_json_file()`.

O [backend.py](backend.py) monta a figura usada neste playground e exporta
JSON paramétrico, PNG e SVG. Execute na raiz do repositório.

```sh
uv run --with './packages/python[image]' python examples/standalone/line_chart_playground/backend.py
```

Use `--format png` ou `--format svg` para escolher um formato de imagem.
O destino padrão é `dist/line-chart/`. O [servidor compartilhado](../server.py)
também oferece os exemplos de [PcChart](../pc_chart_playground/README.md)
e [KRelChart](../krel_chart_playground/README.md).

Passe `legend_position="top-left"` ao `LineChartConfig` ou
`"legend_position": "top-left"` no JSON para fixar o canto superior esquerdo.
O padrão é `auto`. A escolha estima a área da legenda e a porção das curvas que
ela cobriria em cada canto, levando em conta a escala e a direção dos eixos.

| Chave para `updateParameters()` | Valor |
|---|---|
| `series.<id>.points` | Lista de pares numéricos X/Y em ordem de desenho |
| `series.<id>.name` | Nome da legenda |
| `series.<id>.color` | Cor em `#RRGGBB` |
| `series.<id>.dash` | `solid`, `dot`, `dash`, `longdash`, `dashdot` ou `longdashdot` |
| `axes.x.title` e `axes.y.title` | Título de cada eixo |
| `axes.x.scale` e `axes.y.scale` | `linear` ou `log` |
| `axes.x.direction` e `axes.y.direction` | `ascending` ou `descending` |
| `axes.x.show_grid` e `axes.y.show_grid` | `true` para exibir ou `false` para ocultar a grade |
| `axes.x.grid_color` e `axes.y.grid_color` | Cor em `#RRGGBB` |
| `axes.x.grid_opacity` e `axes.y.grid_opacity` | Número de `0` a `1`, aplicado à grade principal e atenuado na secundária |
| `legend.position` | `auto`, `top-right`, `top-left`, `bottom-right` ou `bottom-left` |

`<id>` é definido no Python para cada série, por exemplo `series.pc.points`.
O payload inicial estabelece o conjunto de séries. Para incluir ou remover
uma série inteira, envie uma nova figura ao `PlotlyRenderer.update()`.
