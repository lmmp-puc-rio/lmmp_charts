# Playground de BarChart

O [backend.py](backend.py) carrega o [example.json](example.json) como
`BarChartConfig`. O exemplo combina uma série de cor única com outra que
usa uma paleta por barra. Os dois espaçamentos começam em zero.

Na raiz do repositório, execute:

```sh
npm --prefix packages/typescript run build
uv run --with ./packages/python python examples/standalone/server.py --port 8769
```

Abra [http://127.0.0.1:8769/bar](http://127.0.0.1:8769/bar).
Os inputs atualizam o gráfico diretamente. Escolha barras verticais ou
horizontais, o modo lateral, empilhado ou empilhado por sinal e ajuste os
espaçamentos. Use uma cor
`#RRGGBB` para toda a série ou várias cores, uma por linha, para a paleta.

Os controles dos eixos acompanham seus papéis: categorias/posições e
valores. Ao trocar a orientação, títulos, limites, direção e grade
acompanham os dados. O eixo de categorias/posições permanece linear;
apenas o eixo de valores oferece escala logarítmica.

Os rótulos e valores são informados um por linha. Para mudar a quantidade
de barras, ajuste os dois campos e a paleta quando aplicável. A figura
anterior permanece visível enquanto os tamanhos forem incompatíveis.

Cada série fica em um painel colapsável. Clique no nome para abrir ou
recolher seus campos sem apagar os valores. O cabeçalho acompanha o nome
editado e a quantidade de barras. A primeira série começa aberta.

Clique em **Adicionar série** para criar outra série no navegador. Ela
copia as categorias e os valores atuais da primeira série, recebe nome e
cor próprios e abre seu painel para edição. As edições das séries e dos
eixos são preservadas. O limite é de 32 séries, seguindo o modelo Python.

O helper [`../_shared/bar_series.mjs`](../_shared/bar_series.mjs) monta a
nova figura e seus bindings. O playground usa `PlotlyRenderer.update()`
para essa mudança de estrutura e `updateParameters()` para as edições dos
campos, sem chamadas adicionais à API. Para executar os testes do helper:

```sh
node --test examples/standalone/bar_chart_playground/test_series.mjs
```

Para gerar JSON paramétrico, PNG e SVG estático:

```sh
uv run --with './packages/python[image]' python examples/standalone/bar_chart_playground/backend.py
```

O destino padrão é `dist/bar-chart/`. Use `--mathjax caminho/tex-svg.js`
para renderizar fórmulas com MathJax local, `--format png` ou `--format svg`
para escolher a imagem e `--output-dir` para alterar o destino.

O [guia do BarChart](../../../docs/guidelines/bar_chart.md) descreve os
parâmetros, limites e métodos de saída. O formulário compartilhado em
[`../_shared/line_chart.js`](../_shared/line_chart.js) mostra a ligação dos
tipos do contrato aos inputs e a fila de atualizações locais.
