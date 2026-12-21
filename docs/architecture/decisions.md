# Decisões arquiteturais aprovadas

## 2026-11-05 — estrutura para GitHub e Codex

1. Documentação em Markdown centralizada na raiz `docs/`.
2. Pares de pacotes por linguagem: `packages/python/` e `packages/typescript/` (o nome publicado npm continua `@lmmp/charts`).
3. No Python, renomear `backends/` para **`rendering/`**. Essa camada converte geometria e parâmetros nos formatos gráficos escolhidos; não é o backend servidor da aplicação.
4. Padronizar a classe pública em `charts/interfacial_chart.py`: **`InterfacialChart`**.
5. Padronizar os construtores específicos da tecnologia em `rendering/<technology>/interfacial_builder.py`: **`InterfacialBuilder`**. Classe antiga `InterfacialPlotlyBuilder` mantida apenas como alias de compatibilidade no novo módulo.
6. **Não criar `scene/`**. A divisão Chart + Builder é suficiente no momento; futura abstração exige motivação concreta e nova aprovação.
7. Preservar a saída padrão Plotly da API pública.

## Decisões anteriores preservadas

- `uv` + `pyproject.toml` para pacote Python `lmmp-charts`, versão de desenvolvimento `0.4.0`.
- `numpy` e `plotly` como dependências diretas obrigatórias; `kaleido` opcional para exportação de imagens estáticas.
- Backend Python de figuras interfaciais Plotly + interpretador de expressões do SVG paramétrico Python/TypeScript.
- O TypeScript deve ser genérico: recebe documentos da API, calcula bindings e atualiza os elementos da GUI sem lógica científica específica da rocha/fluido.
- O SVG interativo completo usará expressões declarativas seguras (não scripts arbitrários embutidos).
- Para o gráfico de contato, o referencial de todos os ângulos é o lado molhante em relação à rocha, com `0 <= theta_receding < theta < theta_advancing < 90`.
- Alterações visuais no gráfico interfacial exigem aprovação específica.

**Status:** reorganização aprovada e incorporada, não constitui release ou tag Git.

## 2026-11-10 — organização da camada paramétrica por formato

1. Agrupar comportamento paramétrico sob `parametric/`, separado de `charts/` e `rendering/`.
2. Colocar o avaliador declarativo compartilhável em `parametric/expressions/`.
3. Colocar o contrato, validação e bindings específicos do SVG em `parametric/svg/`.
4. Reservar `parametric/plotly/` para bindings paramétricos Plotly futuros; não criar APIs/diretórios vazios nem afirmar que esse suporte está implementado.
5. Manter `rendering/<technology>/` como responsabilidade Python para produzir a representação inicial; `renderers/<technology>/` TypeScript exibe e atualiza no navegador.
6. Manter `types/` TypeScript como localização dos tipos de transporte. O avaliador atual inclui construção de SVG path; esse comportamento permanece parte do contrato SVG atual e não representa, por si só, suporte paramétrico Plotly.
7. Não mudar o contrato `lmmp-parametric-svg` v1.0.0, a geometria ou a aparência aprovada do gráfico Plotly.

**Status:** organização de diretórios aprovada. A geração do SVG interfacial e o renderer SVG seguro estão implementados na branch de desenvolvimento; integração paramétrica Plotly e wrappers React continuam planejados.

## 2026-11-12 — separar primitivas geométricas e geometria interfacial

1. `geometry/rectangle.py` e `geometry/triangle.py` definem as formas geométricas genéricas `Rectangle` e `Triangle`, sem conhecimento de fluidos, rocha, molhabilidade ou renderização.
2. `geometry/interfacial.py` calcula as coordenadas específicas das interfaces e as estruturas `InterfacialCoordinates`, `FlatInterfaceCoordinates` e `CornerInterfaceCoordinates`, compondo as formas genéricas e `CurveGeometry`.
3. A geometria interfacial permanece independente de Plotly e SVG. Os builders por formato recebem suas coordenadas e produzem somente a representação correspondente.
4. Não introduzir `scene/`; manter os builders em `rendering/<technology>/`.

**Status:** implementado em `fix/pythonGeometry`.

## 2026-12-02 — atualização local de parâmetros no Plotly

1. Preservar `InterfacialChart.generate()` e o payload `{ data, layout, config }` existentes.
2. Adicionar `generate_parametric()`, que anexa ao payload um documento versionado `lmmp-parametric-plotly/1.0.0` contendo o contrato SVG paramétrico existente.
3. Reutilizar os mesmos oito parâmetros, expressões e restrições SVG para atualizações locais Plotly; o TypeScript mapeia targets allowlisted para traces e annotations e não reimplementa fórmulas científicas.
4. `PlotlyRenderer.updateParameters()` atualiza localmente com `Plotly.react()`. Outros parâmetros ou mudanças não declaradas continuam exigindo geração no backend.

**Status:** implementado para `InterfacialChart`; o contrato nativo de bindings `parametric/plotly` permanece futuro.

## 2026-12-13 — LineChart e duas variantes de bindings Plotly

1. `LineChart` recebe uma configuração com séries identificadas, pares de pontos, estilos de linha e eixos. O padrão Chart + Builder permite a `PcChart` e `KRelChart` fornecer presets e reutilizar essa configuração por composição.
2. `lmmp-parametric-plotly/1.0.0` aceita duas variantes no mesmo `PlotlyRenderer`. `InterfacialChart` entrega `parametric.document`. `LineChart` entrega `parametric.parameters` e `parametric.bindings` com alvos nativos de Plotly.
3. O renderer escolhe a variante pelo conteúdo de `parametric`. Categorias de GUI como `axisChart` e `drawingChart` podem orientar os controles da aplicação independentemente da variante.
4. Bindings nativos identificam séries pelo ID estável e eixos pelo ID explícito. A substituição de pontos valida e aplica os pares X/Y juntos. A GUI pode editar as séries existentes e os dois eixos sem nova requisição.
5. O formato do payload e a versão de desenvolvimento dos pacotes seguem independentes. Os pacotes Python e npm permanecem em `0.4.0`.

**Status:** `LineChart` e seu playground implementados na branch de desenvolvimento. Presets de domínio e composição entre charts seguem como incrementos futuros.

## 2026-12-14 — Presets de pressão capilar e permeabilidade relativa

1. `PcChart` e `KRelChart` compõem `LineChart` para reaproveitar a figura, os estilos e a legenda automática. Ambos fixam a grade e os limites da saturação em `0..100%`.
2. `PcChart` recebe fase e unidade de pressão no construtor e expõe pontos, nome, cor e traço da série única. O eixo Y acompanha os pontos de pressão após edições locais.
3. `KRelChart` usa o domínio fechado `0..1` para permeabilidade relativa. Seu payload permite alterar a fase do eixo de saturação e os pontos, nomes, cores e traços de cada série.
4. Os exemplos entregam JSON paramétrico Plotly e imagens PNG e SVG estáticas. Os playgrounds compartilham os controles gerados a partir do contrato nativo.

## 2026-12-15 — Métodos de saída comuns e construtores por gráfico

1. `InterfacialChart`, `LineChart`, `PcChart` e `KRelChart` compartilham `generate()`, `generate_parametric()` e `to_figure()`, para produzir respectivamente a figura Plotly serializável, a figura com contrato paramétrico e o objeto Plotly Python.
2. Os construtores atendem à configuração de cada gráfico. `InterfacialChart` recebe o modelo físico `Wettability` e `LineChart` recebe `LineChartConfig`, com séries e eixos configuráveis.
3. `PcChart` e `KRelChart` mantêm argumentos diretos e compõem internamente um `LineChartConfig`. Os presets fixam parte da configuração e não exigem modelos públicos próprios.
4. Os guidelines são nomeados pelo gráfico: `interfacial_chart.md`, `line_chart.md` e `saturation_charts.md`. Eles documentam entradas, saídas e parâmetros locais de cada caso.
5. Gráficos `axisChart`, como `LineChart`, `PcChart` e `KRelChart`, usam `parametric.parameters` e `parametric.bindings` diretamente. Gráficos `drawingChart` usam `parametric.document` para descrever parâmetros, expressões, restrições e alvos específicos do desenho. O `InterfacialChart` reaproveita ali seu contrato SVG. Essas categorias descrevem as famílias de gráficos e não acrescentam um campo obrigatório ao payload nem alteram sua versão.
6. `PcChart` também expõe `phase` no contrato nativo para atualizar localmente o título LaTeX da saturação, reutilizando o mesmo binding declarativo e a validação usados pelo `KRelChart`. A unidade de pressão continua definida no Python.

## 2026-12-15 — BarChart e HistChart

1. `BarChart` é um primitivo `axisChart` com `BarChartConfig` e `BarSeries`, seguindo Chart + Builder. Reutiliza `AxisSpec`, o estilo cartesiano, a legenda e os métodos `generate()`, `generate_parametric()` e `to_figure()`.
2. O primitivo aceita posições numéricas ou categorias, múltiplas séries agrupadas/empilhadas, uma cor por série ou por barra e espaçamentos entre grupos e dentro deles. Os espaçamentos padrão são zero.
3. `HistChart` compõe `BarChart` por preset. Recebe limites de bins, contagens e a média previamente calculada, mantendo amostras grandes no backend. Os títulos X e Y são entradas, permitindo usar “Contagem de poros” e “Contagem de gargantas” em figuras distintas.
4. A média é uma entrada independente, preservada sem estimativa pelos centros dos bins. A representação padrão usa barras azuis com contorno escuro, fundo branco sem grade e linha vertical laranja pontilhada na média.
5. Os parâmetros seguem diretamente em `parametric.parameters` e `parametric.bindings`. O renderer aceita alvos nativos para barras, limites de bins e marcadores verticais identificados por nome. O TypeScript apenas aplica geometria e estilos declarados, sem agregar amostras nem calcular estatísticas da rede.
6. Os playgrounds individuais `/bar` e `/hist` reutilizam o formulário compartilhado e aparecem no índice. Cada pasta mantém o próprio exemplo JSON e o backend Python que exporta JSON paramétrico Plotly, PNG e SVG estático. As versões dos pacotes e contratos permanecem inalteradas.
7. O playground BarChart permite incluir séries localmente e organiza seus campos em painéis colapsáveis. O helper da aplicação copia uma série válida, cria um ID único e acrescenta parâmetros e bindings à figura. A mudança de estrutura usa `PlotlyRenderer.update()` com a figura completa e os valores correntes da GUI; edições posteriores seguem usando `updateParameters()`. A API pública do renderer permanece inalterada.

## 2026-12-16 — Orientação das barras e separação do HistChart

1. `BarChartConfig.orientation` aceita `v` (padrão) e `h`. `x_axis` mantém o papel lógico de categorias/posições e `y_axis` o de valores; títulos, grades, direções e limites acompanham os dados ao trocar a orientação. O eixo de categorias/posições sempre é linear, inclusive para posições numéricas. Apenas o eixo de valores pode ser logarítmico.
2. A entrada anterior do `HistChart` com agregados é substituída por amostras completas, número de bins e limites X/Y. A biblioteca calcula os limites dos bins, contagens, média e mediana no Python. O limite X define os bins; os limites Y são de exibição. As estatísticas usam todas as amostras.
3. O payload do HistChart contém somente os resultados agregados. No frontend, o contrato expõe cores das barras, seleção de média/mediana, cor/traço da linha estatística, nomes das legendas e títulos. Dados, escalas, limites, grades e orientação ficam fora dos parâmetros locais.
4. A aparência padrão do HistChart continua com fundo branco, sem grade, barras verticais azuis, eixos lineares e média em linha vertical laranja pontilhada. A mediana precomputada pode ser selecionada sem nova requisição.
5. Dois marcadores identificados por `templateitemname` mantêm suas coordenadas fixas. Bindings genéricos de visibilidade, nome, cor e traço permitem a seleção e os ajustes de aparência. Expressões de visibilidade são booleanas e usam a gramática segura existente. Nenhuma estatística é calculada no TypeScript.
