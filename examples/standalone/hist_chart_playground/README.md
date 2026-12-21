# Playground de HistChart

O [example.json](example.json) é a entrada do backend: contém 2.000 amostras,
o número de bins, os limites do gráfico e os títulos. O [backend.py](backend.py)
entrega esses dados ao `HistChart`. A biblioteca calcula bins, contagens,
média e mediana. O payload do navegador não contém as amostras.

Na raiz do repositório, execute:

```sh
npm --prefix packages/typescript run build
uv run --with ./packages/python python examples/standalone/server.py --port 8769
```

Abra [http://127.0.0.1:8769/hist](http://127.0.0.1:8769/hist).
Os controles permitem mudar as cores das barras, selecionar média ou
mediana, ajustar a cor e o traço da linha estatística e editar os nomes
das legendas e os títulos. O título Y pode ser **Contagem de poros** ou
**Contagem de gargantas**. Todas essas edições são locais.

O estilo inicial usa barras verticais azuis, fundo branco sem grade,
eixos lineares e média em linha vertical laranja pontilhada. Para alterar
amostras, bins ou limites, ajuste a entrada no Python e gere outro payload.

Para gerar JSON paramétrico, PNG e SVG estático:

```sh
uv run --with './packages/python[image]' python examples/standalone/hist_chart_playground/backend.py
```

O destino padrão é `dist/hist-chart/`. As opções `--format`, `--output-dir`
e `--mathjax caminho/tex-svg.js` seguem o padrão dos demais exemplos.
Consulte o [guia do HistChart](../../../docs/guidelines/hist_chart.md) para a
semântica de limites e estatísticas.
