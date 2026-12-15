# PcChart e KRelChart

Os dois presets usam o `LineChart` para desenhar as séries e mantêm o fundo,
a moldura, as marcas dos eixos e a posição automática da legenda. As grades
dos dois eixos usam cinza claro fixo. A saturação é dada em porcentagem, de
`0` a `100`.

## Construtores e métodos de saída

`PcChart` e `KRelChart` são presets do [LineChart](line_chart.md). Eles recebem
diretamente os dados e as opções de domínio e montam internamente um
`LineChartConfig`, reaproveitando sua validação e renderização por composição.

O `LineChart` genérico recebe um `LineChartConfig` porque permite configurar
livremente séries e eixos. O [InterfacialChart](interfacial_chart.md) recebe
um `Wettability`, que representa o modelo físico de rocha, fluidos e ângulos.
Nos presets, os títulos, limites e estilos fixos já são estabelecidos pelo
tipo de gráfico. Os argumentos diretos mantêm simples essa configuração
menor, sem exigir que o usuário monte os eixos do gráfico genérico.

O padrão compartilhado está nos métodos de saída:

| Método | Resultado nos quatro gráficos |
|---|---|
| `generate()` | Dicionário Plotly com `data`, `layout` e `config` |
| `generate_parametric()` | A mesma figura com o contrato de parâmetros editáveis pelo frontend |
| `to_figure()` | Objeto `plotly.graph_objects.Figure`, que pode ser exportado em PNG ou SVG |

Nos presets, os parâmetros locais ficam em `payload.parametric.parameters`,
como no `LineChart`. O `InterfacialChart` usa
`payload.parametric.document.parameters` para reaproveitar seu contrato SVG.
O mesmo `PlotlyRenderer` interpreta as duas variantes.

`LineChart`, `PcChart` e `KRelChart` pertencem à família `axisChart`. O
`InterfacialChart` é um `drawingChart`, cujo documento descreve os detalhes
específicos do desenho. Essas categorias não adicionam um campo obrigatório
ao payload nem exigem uma versão diferente do renderer.

## Pressão capilar

```python
from lmmp_charts import PcChart

chart = PcChart(((12, 145), (38, 62), (90, 4)), phase="água", pressure_unit="kPa")
payload = chart.generate_parametric()
```

O eixo X exibe `φ` com a fase em subscrito e a unidade `%`. O eixo Y exibe
`P` com subscrito `c` e a unidade de pressão fornecida. Os dois títulos são
gerados em LaTeX. O limite da pressão é calculado a partir dos pontos.
A fase inicial e `pressure_unit` são definidos no Python. A fase do eixo X
também pode ser alterada localmente, junto com os quatro parâmetros da série.
A unidade de pressão continua configurada no Python.

| Parâmetro editável | Efeito |
|---|---|
| `phase` | Fase exibida no título LaTeX do eixo de saturação |
| `series.pc.points` | Pares `[saturação em %, pressão capilar]` |
| `series.pc.name` | Nome da série na legenda, com suporte a LaTeX |
| `series.pc.color` | Cor da linha em `#RRGGBB` |
| `series.pc.dash` | Padrão do traço |

## Permeabilidade relativa

```python
from lmmp_charts import KRelChart, LineSeries

chart = KRelChart((
    LineSeries("water", "Água", ((0, 0), (50, 0.2), (100, 1))),
    LineSeries("oil", "Óleo", ((0, 1), (50, 0.3), (100, 0)), dash="dash"),
), phase="água")
payload = chart.generate_parametric()
```

O eixo da saturação vai de `0` a `100%`. O eixo `K_r [-]` vai de `0` a `1`.
Os dois limites são inclusivos e se aplicam tanto no Python quanto nas
atualizações locais do TypeScript. Os nomes da legenda vêm das séries
enviadas ao construtor e podem ser editados localmente.
Cada `LineSeries` mantém seu identificador estável, independentemente do
nome exibido na legenda. A fase também pode ser alterada localmente neste preset.

| Parâmetro editável | Efeito |
|---|---|
| `phase` | Fase exibida no título LaTeX do eixo de saturação |
| `series.<id>.points` | Pares `[saturação em %, permeabilidade relativa]` |
| `series.<id>.name` | Nome da série na legenda, com suporte a LaTeX |
| `series.<id>.color` | Cor da linha em `#RRGGBB` |
| `series.<id>.dash` | Padrão do traço |

## Exemplos e playgrounds

Na raiz do repositório, execute os [exemplos de pressão capilar](../../examples/standalone/pc_chart_playground/backend.py)
e de [permeabilidade relativa](../../examples/standalone/krel_chart_playground/backend.py).
Cada comando grava três arquivos na pasta do gráfico em `dist/pc-chart/`
ou `dist/krel-chart/`. O `.json` contém o payload paramétrico. O `.png` e o `.svg`
são exportações estáticas pelo Kaleido.

O mesmo objeto `chart` pode ser usado nas três saídas. Por exemplo:

```python
figure_data = chart.generate()
interactive_data = chart.generate_parametric()
figure = chart.to_figure()
figure.write_image("chart.png")
figure.write_image("chart.svg")
```

As imagens não carregam os bindings de atualização local. O SVG paramétrico
interpretado pelo `SvgRenderer` está disponível atualmente para o
`InterfacialChart`. Para `LineChart`, `PcChart` e `KRelChart`, use o contrato
paramétrico Plotly quando precisar de edição no navegador.

```sh
uv run --with './packages/python[image]' python examples/standalone/pc_chart_playground/backend.py
uv run --with './packages/python[image]' python examples/standalone/krel_chart_playground/backend.py
```

Use `--mathjax caminho/tex-svg.js` para renderizar LaTeX com um bundle local
ao exportar imagens. Use `--output-dir` para escolher a pasta de saída.

Para testar alterações locais no `PlotlyRenderer` TypeScript, inicie o
[servidor do playground de linhas](../../examples/standalone/line_chart_playground/README.md)
e abra `/pc` ou `/krel`. Os controles são criados a partir de
`payload.parametric.parameters` e de seus bindings. As edições válidas
atualizam o gráfico no navegador.

Com o payload já montado, cada formulário envia apenas as chaves que deseja
alterar. Aguarde cada chamada antes de aplicar a próxima edição.

```ts
await pcRenderer.updateParameters({
  phase: "óleo",
  "series.pc.points": [[12, 145], [38, 59], [90, 4]],
  "series.pc.dash": "dot",
});

await krelRenderer.updateParameters({
  phase: "óleo",
  "series.oil.color": "#7A4527",
});
```
