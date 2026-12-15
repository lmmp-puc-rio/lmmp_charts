# Playground de KRelChart

O [backend.py](backend.py) lê as séries de água e óleo em [example.json](example.json),
usando a mesma configuração no playground e na exportação. A [página](index.html)
permite editar os pontos, os nomes na legenda, as cores, os padrões dos traços e a fase exibida no
eixo de saturação. Os limites são `0–100%` para saturação e `0–1` para Kr.

## Executar

Na raiz do repositório, compile o TypeScript e inicie o servidor compartilhado.

```sh
npm --prefix packages/typescript install
npm --prefix packages/typescript run build
uv run --with ./packages/python python examples/standalone/server.py --port 8769
```

Abra [http://127.0.0.1:8769/krel](http://127.0.0.1:8769/krel).

## Exportar o exemplo Python

```sh
uv run --with './packages/python[image]' python examples/standalone/krel_chart_playground/backend.py
```

O comando gera `krel_chart.json`, `krel_chart.png` e `krel_chart.svg` em
`dist/krel-chart/`. Use `--output-dir` para escolher outra pasta,
`--format png` ou `--format svg` para escolher a imagem e `--mathjax caminho/tex-svg.js`
para usar um bundle local na renderização dos títulos.

O [guia dos presets de saturação](../../../docs/guidelines/saturation_charts.md)
detalha os argumentos diretos do construtor, os métodos de saída comuns aos
gráficos, os controles e as validações. O JavaScript e o CSS compartilhados
ficam em [`../_shared/`](../_shared/).
