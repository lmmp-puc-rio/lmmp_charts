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
