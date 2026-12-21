# Continuidade do projeto no Codex/VS Code

## Objetivo

Desenvolver a biblioteca reutilizável `lmmp_charts` (Python e TypeScript). A API Python define modelos, validação, geometria e os documentos gráficos; o frontend apresenta e atualiza os gráficos localmente em aplicações que consomem seus contratos.

## Resumo das decisões de arquitetura aprovadas

- `docs/`, `packages/python/`, `packages/typescript/`.
- Python `charts/` para a classe pública `InterfacialChart`; `rendering/plotly/interfacial_builder.py` e `rendering/svg/interfacial_builder.py` definem builders `InterfacialBuilder` separados por namespace.
- `geometry/Rectangle`, `geometry/Triangle` e `geometry/CurveGeometry` são genéricos; `geometry/InterfacialGeometry` compõe essas primitivas para calcular coordenadas sem depender de um formato de renderização.
- **Não utilizar `scene/`.** Abstrações comuns podem ser adicionadas mais tarde mediante necessidade comprovada e aprovação.
- A camada paramétrica fica sob `parametric/`. `expressions/` avalia a gramática declarativa e `svg/` contém o documento reaproveitado pelo `InterfacialChart`. `plotly/` contém os bindings diretos usados pelo `LineChart`.
- O avaliador gera SVG paths; `PlotlyRenderer` converte apenas os targets allowlisted desses bindings para traces e annotations do `InterfacialChart`.
- Python `InterfacialChart.generate()` por padrão retorna figura Plotly.js `dict` (data, layout, config). `generate_parametric()` acrescenta um documento paramétrico para atualizações sem request e preserva o retorno padrão.
- Referência visual interfacial **v5** congelada; preservar geometria, estilos, traços, anotações e posição das fases.
- O diagrama usa molhabilidade medida **do lado do fluido molhante**, ângulos absolutos com a relação `0 <= theta_receding < theta < theta_advancing < 90` para renderização.
- SVG paramétrico: documento versionado `lmmp-parametric-svg/1.0.0`, atualizador genérico TypeScript sem fórmulas de menisco específicas.

## Estado exato na entrega

Implementado: modelos, geometria, gráfico Plotly de referência, façade `InterfacialChart`, avaliadores em `parametric/expressions`, documento SVG paramétrico em `parametric/svg` e cálculo de patches, builders Python Plotly/SVG, `SvgRenderer` e `PlotlyRenderer` TypeScript. `InterfacialChart.generate_parametric()` fornece os bindings para atualização local Plotly.

`LineChart` e os presets `PcChart` e `KRelChart` usam os bindings nativos de `parametric/plotly`. Os playgrounds `/line`, `/pc` e `/krel` compartilham o formulário gerado a partir dos parâmetros. Composição de figuras e wrappers React definitivos seguem como incrementos futuros. Para exibir o SVG transportado, use `SvgRenderer`.

Os quatro gráficos compartilham `generate()`, `generate_parametric()` e `to_figure()`. Os construtores permanecem específicos: `Wettability` para `InterfacialChart`, `LineChartConfig` para `LineChart` e argumentos diretos para os presets `PcChart` e `KRelChart`. Consulte os guias em `docs/guidelines/` para os exemplos e parâmetros disponíveis.

Na branch `BarCharts`, `BarChart` acrescenta o primitivo de barras com `BarChartConfig` e `BarSeries`, orientação `v`/`h` e eixo lógico de categorias/posições sempre linear. `HistChart` compõe esse primitivo e recebe todas as amostras, número de bins e limites no Python; a biblioteca calcula bins, contagens, média e mediana. O frontend do HistChart só edita cores, estatística exibida, cor/traço da linha, legendas e títulos, mantendo os eixos lineares e as barras verticais. Os playgrounds `/bar` e `/hist` usam o contrato nativo sem `.document` e o mesmo servidor standalone. As amostras não são transportadas ao navegador.

Versões: pacote Python e npm `0.4.0` (desenvolvimento, sem release); contrato SVG `1.0.0`.

## Começo recomendado no Codex

1. Abra a pasta **raiz deste repositório**, não `packages/python` isoladamente.
2. Leia `AGENTS.md`, `README.md`, `docs/architecture/decisions.md` e `docs/architecture/project_structure.md`.
3. Para publicar a base, siga `docs/development/github_setup.md`.
4. Execute os testes descritos em `docs/development/testing.md` antes de propor alterações.
5. Amplie os testes automatizados de browser para validar os renderers SVG e Plotly sem modificar a saída Plotly aprovada.
6. Solicite aprovação antes de grandes refatorações ou mudanças no contrato.

## Uso do histórico deste chat

Este arquivo registra decisões tecnicamente relevantes, mas **não contém o texto integral da conversa**. O Codex no VS Code não deve pressupor acesso automático ao histórico ou à memória do projeto ChatGPT. Quando necessário, forneça o link/texto da conversa ou uma síntese adicional no prompt. O conteúdo versionado do repositório é a referência prática mais confiável para continuidade.
