# HistChart

`HistChart` recebe as amostras no Python e compõe o [BarChart](bar_chart.md)
para gerar uma distribuição de contagens. A biblioteca calcula os limites
dos bins, as contagens, a média e a mediana antes de gerar o payload.

O estilo padrão usa fundo branco, sem grade, barras verticais azuis com
contorno escuro e uma linha vertical laranja pontilhada na média. Os dois
eixos permanecem lineares. A legenda identifica a distribuição e a
estatística selecionada.

## Dados e cálculo no backend

```python
import numpy as np
from lmmp_charts import HistChart

# Todas as amostras são entregues à biblioteca no backend Python.
samples = np.array([1.0, 1.2, 1.4, 2.0, 3.1, 8.0])
chart = HistChart(
    samples,
    bins=5,
    x_range=(0, 10),
    y_range=(0, 5),
    x_title=r"$d\,[\mu\mathrm{m}]$",
    y_title="Contagem de poros",
    name="Poros",
    mean_name="Média",
    median_name="Mediana",
)
interactive_data = chart.generate_parametric()
figure_data = chart.generate()
figure = chart.to_figure()
```

| Entrada Python | Uso |
|---|---|
| `samples` | Sequência ou array NumPy unidimensional, não vazio, de números reais finitos |
| `bins` | Número inteiro de bins, entre 1 e 10.000; padrão 30 |
| `x_range` | Limites dos bins e do eixo X; se omitido, são derivados das amostras |
| `y_range` | Limites visíveis do eixo Y; se omitido, são calculados a partir das contagens |
| `x_title`, `y_title` | Títulos, incluindo LaTeX |
| `name` | Nome da distribuição na legenda |
| `mean_name`, `median_name` | Nomes das duas estatísticas na legenda |
| `color` | Cor inicial das barras, única ou uma por bin |

`x_range` determina bins de larguras iguais usando `numpy.histogram()`.
Os intervalos incluem o limite esquerdo e excluem o direito, exceto o último
bin, que também inclui o último limite. Amostras fora do intervalo definido
não entram nas contagens. A média e a mediana são calculadas sobre **todas**
as amostras fornecidas, inclusive as que ficam fora dos limites visíveis.
Escolha limites que incluam a estatística quando desejar ver sua linha.

`y_range` controla a janela de exibição e pode recortar barras mais altas.
Sem limites explícitos, o gráfico ajusta a janela e mantém marcas nos dois
extremos. Para amostras constantes, a biblioteca cria um intervalo não nulo.

As amostras ficam no backend. O payload transporta as barras agregadas e
as duas posições estatísticas já calculadas. O [exemplo Python](../../examples/standalone/hist_chart_playground/backend.py)
mostra a chamada ao `HistChart` sem calcular contagens ou estatísticas fora
da biblioteca.

## Ajustes disponíveis no frontend

O HistChart usa `parametric.parameters` e `parametric.bindings`, sem
`.document`. O contrato expõe somente estes ajustes:

| Chave | Efeito |
|---|---|
| `series.distribution.color` | Cor única ou uma cor por barra |
| `series.distribution.name` | Nome da distribuição na legenda |
| `histogram.statistic` | `mean` para média ou `median` para mediana |
| `histogram.line_color` | Cor da linha estatística |
| `histogram.line_dash` | `solid`, `dot`, `dash`, `longdash`, `dashdot` ou `longdashdot` |
| `histogram.mean_name` | Nome da média na legenda |
| `histogram.median_name` | Nome da mediana na legenda |
| `axes.x.title`, `axes.y.title` | Títulos dos eixos |

```ts
await renderer.updateParameters({
  "histogram.statistic": "median",
  "histogram.line_color": "#7A2DA0",
  "histogram.line_dash": "dash",
  "histogram.median_name": "Mediana dos poros",
  "series.distribution.color": "#2056A4",
  "axes.y.title": "Contagem de poros",
});
```

O seletor exibe uma das duas linhas precomputadas. Os bindings de
visibilidade usam expressões declarativas do backend, e os nomes das
legendas são independentes. As posições calculadas não são entradas
editáveis. Bins, contagens, amostras, limites, escalas, grades e orientação
também não fazem parte dos parâmetros do frontend. Alterar os dados exige
gerar outro payload no Python.

O [playground individual](../../examples/standalone/hist_chart_playground/README.md)
mostra somente os nove ajustes de aparência. As mudanças são locais e
preservam dados e limites. Paletas com tamanho incompatível e nomes vazios
recebem mensagens junto aos campos, mantendo a última figura válida.

Os métodos de saída seguem o padrão dos demais gráficos. `generate()`
retorna a figura Plotly, `generate_parametric()` acrescenta o contrato
local e `to_figure()` permite exportar PNG e SVG estáticos com Kaleido.
