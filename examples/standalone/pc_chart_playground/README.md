# Playground de PcChart

O [backend.py](backend.py) lê [example.json](example.json) para criar o exemplo
de pressão capilar usado no playground e na exportação. A [página](index.html)
exibe os parâmetros de pontos, nome na legenda, cor e padrão do traço da série,
além da fase no eixo X. A fase inicial e a unidade de pressão vêm do Python.
Editar o campo **Fase no eixo de saturação** atualiza diretamente o título
LaTeX do eixo X, sem botão nem nova requisição. A unidade de pressão permanece
definida no Python.

O [guia dos presets de saturação](../../../docs/guidelines/saturation_charts.md)
explica os argumentos diretos do construtor e os métodos de saída comuns ao
LineChart e ao InterfacialChart.

## Executar

Na raiz do repositório, compile o TypeScript e inicie o servidor compartilhado.

```sh
npm --prefix packages/typescript install
npm --prefix packages/typescript run build
uv run --with ./packages/python python examples/standalone/server.py --port 8769
```

Abra [http://127.0.0.1:8769/pc](http://127.0.0.1:8769/pc).

## Exportar o exemplo Python

```sh
uv run --with './packages/python[image]' python examples/standalone/pc_chart_playground/backend.py
```

O comando gera `pc_chart.json`, `pc_chart.png` e `pc_chart.svg` em
`dist/pc-chart/`. Use `--output-dir` para escolher outra pasta,
`--format png` ou `--format svg` para escolher a imagem e `--mathjax caminho/tex-svg.js`
para usar um bundle local na renderização dos títulos.

O [guia de parâmetros](../../../docs/guidelines/saturation_charts.md)
detalha os controles e as validações. O JavaScript e o CSS compartilhados
ficam em [`../_shared/`](../_shared/).
