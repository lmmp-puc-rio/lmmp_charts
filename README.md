# lmmp_charts

**Versão de desenvolvimento:** `0.4.0` — ainda sem release ou tag Git.

Biblioteca de gráficos científicos LMMP, com API de geração em Python e interpretação/apresentação no navegador em TypeScript. Estrutura aprovada: `charts/` + `rendering/<technology>/interfacial_builder.py`, **sem `scene/`**.

## Pacotes

- [`packages/python`](packages/python): modelos, geometria, contratos paramétricos e geração Plotly/SVG. A API pública inclui `InterfacialChart`, os primitivos `LineChart` e `BarChart` e os presets `PcChart`, `KRelChart` e `HistChart`.
- [`packages/typescript`](packages/typescript): `PlotlyRenderer` consome payloads Plotly e atualiza localmente os parâmetros declarados pelo backend; também inclui o contrato SVG paramétrico e o `SvgRenderer` seguro. Nome npm: `@lmmp/charts`.
- [`docs`](docs): arquitetura, decisões, contrato SVG, relatório e instruções de continuidade para Codex/VS Code.

## Python — desenvolvimento

```bash
uv pip install --editable ./packages/python
# ou, em um projeto gerenciado pelo uv:
uv add --editable /caminho/para/lmmp_charts/packages/python

PYTHONPATH=packages/python/src python -m unittest discover -s tests/python -p 'test_*.py'

cd packages/python && uv build
```

```python
from lmmp_charts import InterfacialChart, Wettability
model = Wettability.from_json_file('examples/standalone/interfacial_plotly_playground/example.json')
payload = InterfacialChart(model).generate()  # dict Plotly data/layout/config
interactive_payload = InterfacialChart(model).generate_parametric()
```

`kaleido` é dependência opcional para exportações estáticas (`.[image]`); Chrome/Chromium pode ser necessário.

### Exportar um LineChart em PNG e SVG

O [exemplo Python de exportação](examples/standalone/line_chart_playground/backend.py) gera os dois
arquivos em `dist/line-chart/`. Execute na raiz do repositório.

```bash
uv run --with './packages/python[image]' python examples/standalone/line_chart_playground/backend.py
```

Use `--format png` ou `--format svg` para gerar só um formato e `--output-dir`
para escolher o destino. O Kaleido renderiza a figura com um navegador Chromium
instalado. Defina `BROWSER_PATH` se quiser indicar o executável, por exemplo o
Microsoft Edge. [Exportação estática no Plotly](https://plotly.com/python/static-image-export/)

Os presets [`PcChart` e `KRelChart`](docs/guidelines/saturation_charts.md)
incluem exemplos Python que geram o payload Plotly paramétrico, PNG e SVG.

[`BarChart`](docs/guidelines/bar_chart.md) oferece barras laterais ou empilhadas,
cores por série ou por barra e espaçamentos configuráveis. O preset
[`HistChart`](docs/guidelines/hist_chart.md) recebe amostras, número de bins
e limites no Python, onde calcula contagens, média e mediana. No frontend,
expõe apenas ajustes de aparência, títulos e seleção da estatística.
Ambos incluem exemplos de exportação e playgrounds.

## TypeScript — desenvolvimento

```bash
cd packages/typescript
npm install
npm test
```

```typescript
import { PlotlyRenderer, SvgRenderer, validateParametricDocument, evaluateBindings } from '@lmmp/charts';
```

## Playground local

O [playground Plotly](examples/standalone/interfacial_plotly_playground)
compara a atualização local pelo `PlotlyRenderer` com a figura regenerada pelo
Python. Depois de compilar o TypeScript, execute na raiz do repositório.

```bash
uv run --with ./packages/python python examples/standalone/server.py
```

Acesse `http://127.0.0.1:8767` para o índice dos playgrounds ou
[`/line`](examples/standalone/line_chart_playground/README.md) no mesmo servidor
para editar séries e eixos do `LineChart`.
Use `/pc` para pressão capilar, `/krel` para permeabilidade relativa,
`/bar` para barras, `/hist` para histogramas,
`/interfacial/plotly` e `/interfacial/svg` para o diagrama interfacial.

```bash
PYTHONPATH=packages/python/src python examples/standalone/interfacial_svg_playground/server.py
```

Acesse `http://127.0.0.1:8766`. O playground conecta o builder SVG Python ao `SvgRenderer` compilado localmente.

## Documentação e continuidade no Codex

Leia primeiro [`AGENTS.md`](AGENTS.md) e [`docs/development/codex_handoff.md`](docs/development/codex_handoff.md).

- [Arquitetura e pastas](docs/architecture/project_structure.md)
- [Decisões aprovadas](docs/architecture/decisions.md)
- [Contrato SVG paramétrico v1.0.0](docs/specifications/parametric_svg.md)
- [InterfacialChart e parâmetros para a GUI](docs/guidelines/interfacial_chart.md)
- [LineChart, séries e eixos editáveis](docs/guidelines/line_chart.md)
- [PcChart e KRelChart, presets de saturação](docs/guidelines/saturation_charts.md)
- [BarChart, barras agrupadas e empilhadas](docs/guidelines/bar_chart.md)
- [HistChart, distribuições agregadas e média](docs/guidelines/hist_chart.md)
- [Próximas etapas](docs/development/roadmap.md)
- [Comandos de testes](docs/development/testing.md)
- [Publicar no GitHub e abrir no Codex](docs/development/github_setup.md)
- [Validação da reorganização](docs/development/validation_2026-11-05.md)
- [Relatório anterior de integração](docs/development/integration_report_previous.md)

**Limites atuais:** o builder Python gera o SVG interfacial completo e os bindings paramétricos compartilhados com a atualização local do Plotly. O markup transportado só deve ser inserido no DOM por meio do `SvgRenderer`. O `PlotlyRenderer` aceita alterações locais aos parâmetros expostos pelo payload paramétrico; mudanças em outros dados ou configurações continuam exigindo novo payload do backend. Testes automatizados em navegador e componentes React ainda não foram implementados.
