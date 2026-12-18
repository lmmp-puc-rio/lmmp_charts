# BarChart

`BarChart` é o primitivo de barras verticais ou horizontais da família `axisChart`. Recebe
um `BarChartConfig`, reaproveita `AxisSpec` e oferece os mesmos métodos de
saída de `LineChart`: `generate()`, `generate_parametric()` e `to_figure()`.

## Séries e apresentação

```python
from lmmp_charts import AxisSpec, BarChart, BarChartConfig, BarSeries

model = BarChartConfig(
    series=(
        BarSeries("reference", "Referência", values=(12, 25, 18), labels=("A", "B", "C")),
        BarSeries("sample", "Amostra", values=(9, 18, 24), labels=("A", "B", "C"),
                  color=("#F28E2B", "#59A14F", "#B07AA1")),
    ),
    x_axis=AxisSpec(title="Categorias"),
    y_axis=AxisSpec(title="Valores"),
    mode="group",
    orientation="v",  # "h" para barras horizontais
    gap=0,
    group_gap=0,
)
chart = BarChart(model)
interactive_data = chart.generate_parametric()
```

Cada `BarSeries` possui ID estável, nome na legenda e valores finitos.
`labels` pode conter categorias ou posições X numéricas. Quando omitido,
as posições são `1, 2, …, N`. Todas as séries usam o mesmo tipo de coordenada
X e os rótulos são únicos dentro de cada série. O modelo aceita até 32 séries,
com até 10.000 barras por série.

`color` aceita uma cor `#RRGGBB` para toda a série ou uma lista com uma cor
por barra. O padrão é azul `#1F77B4` em toda a série. Cores diferentes por
série são configuradas no `color` de cada `BarSeries`.

| Campo | Valores e comportamento |
|---|---|
| `mode` | `group` para barras laterais, `stack` para empilhadas ou `relative` para empilhamento separado por sinal |
| `orientation` | `v` para vertical (padrão) ou `h` para horizontal |
| `gap` | Fração de espaço entre posições/grupos, de `0` a `1`, padrão `0` |
| `group_gap` | Fração de espaço entre barras do mesmo grupo, de `0` a `1`, padrão `0` |
| `legend_position` | `auto` ou um dos quatro cantos, como no LineChart |

`x_axis` configura o eixo lógico de categorias/posições e `y_axis` configura
o eixo lógico dos valores. Esses papéis são preservados ao trocar a orientação:
na horizontal, os valores aparecem no X físico e as categorias no Y físico.
Títulos, grades, direções e limites acompanham o respectivo eixo.

O eixo de categorias/posições sempre usa escala linear, mesmo quando as
posições são numéricas. A ordem das categorias pode ser invertida. Apenas o
eixo dos valores oferece escala logarítmica, que exige valores positivos.
O estilo e os demais ajustes são reutilizados do [LineChart](line_chart.md).
Os limites do eixo de valores incluem a base zero e os totais das pilhas na
escala linear. Os limites de posições incluem a largura das barras.

`widths` é uma opção Python para barras com largura física explícita em
coordenadas X numéricas, usada pelo HistChart para representar bins de
larguras diferentes. No Plotly, larguras explícitas definem a geometria das
barras e prevalecem sobre o espaçamento automático.

## Atualização local no TypeScript

O contrato usa `parametric.parameters` e `parametric.bindings`, diretamente,
sem `parametric.document`. A aplicação monta a figura com `PlotlyRenderer`
e usa as chaves declaradas pelo Python:

| Chave | Valor |
|---|---|
| `series.<id>.values` | Lista numérica de alturas |
| `series.<id>.labels` | Lista de categorias ou posições X |
| `series.<id>.name` | Nome da legenda, incluindo LaTeX |
| `series.<id>.color` | Cor única ou lista de cores, uma por barra |
| `bars.mode` | `group`, `stack` ou `relative` |
| `bars.orientation` | `v` ou `h` |
| `bars.gap` | Espaçamento entre grupos de `0` a `1` |
| `bars.group_gap` | Espaçamento dentro do grupo de `0` a `1` |
| `axes.x.*`, `axes.y.*`, `legend.position` | Opções comuns dos eixos e da legenda |

```ts
await renderer.updateParameters({
  "bars.orientation": "h",
  "bars.mode": "stack",
  "bars.gap": 0.1,
  "series.reference.color": "#2056A4",
  "series.sample.color": ["#F28E2B", "#59A14F", "#B07AA1"],
});
```

Ao alterar a quantidade de barras, envie os valores e rótulos compatíveis
na mesma atualização. Se houver uma paleta por barra, ajuste sua quantidade
também. O renderer valida o conjunto antes de redesenhar e mantém a figura
anterior caso os dados sejam inconsistentes.

Os playgrounds exibem as mensagens ao lado dos campos: diferenças entre
valores e categorias/posições destacam os dois inputs e informam as
quantidades encontradas. Uma paleta com tamanho diferente do número de
barras destaca os campos de valores e de cores. Os painéis recolhidos
mantêm um indicador de erros até a correção.

O playground organiza as séries em painéis colapsáveis e inclui
**Adicionar série**. A adição copia a primeira série com os valores atuais
do formulário e registra novos parâmetros e bindings com um ID único.
Essa mudança usa `renderer.update(novaFigura)`, que substitui a figura e o
contrato completos. O helper inclui as edições já feitas nos valores
iniciais dos parâmetros, pois `update()` reinicia os overrides anteriores.
Depois, os novos inputs usam `updateParameters()` normalmente. O limite de
32 séries corresponde ao modelo Python e a adição permanece local.

O [playground](../../examples/standalone/bar_chart_playground/README.md)
converte os inputs para esses tipos no evento `input`, serializa os
redesenhos e exibe erros de edição. O [backend de exemplo](../../examples/standalone/bar_chart_playground/backend.py)
carrega o modelo do JSON da própria pasta e exporta JSON paramétrico, PNG e
SVG estático.
