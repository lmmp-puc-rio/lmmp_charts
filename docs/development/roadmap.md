# Próximos incrementos

1. [x] Implementar `rendering/svg/interfacial_builder.py` no Python, gerando o SVG interfacial completo e bindings paramétricos para ângulos, cores e textos usando `lmmp-parametric-svg` v1.0.0; validar a paridade geométrica.
2. [x] Criar `packages/typescript/src/renderers/svg/SvgRenderer.ts`: analisar e sanitizar o SVG com allowlist, validar patches por atributo, aplicar atualização parcial/atômica e limitar a complexidade; nenhum `innerHTML` direto com conteúdo não validado.
3. [x] Criar `packages/typescript/src/renderers/plotly/PlotlyRenderer.ts` para consumir o payload Python e aplicar localmente os parâmetros permitidos pelo contrato SVG, injetando Plotly.js sem dependência de runtime no pacote.
4. Criar `packages/typescript/src/react/ParametricSvgChart.tsx` e, se necessário, `PlotlyChart.tsx`, mantendo o núcleo sem dependência de React.
5. Testar integração real no navegador/Tauri, perfis de latência e a equivalência com as geometrias aprovadas.
6. Registrar resultados no repositório e só avançar para novos gráficos após aprovação do escopo de cada incremento.

O contrato SVG inclui renderização segura no DOM e um playground standalone. `InterfacialChart.generate_parametric()` permite atualizar no frontend os ângulos, nomes e cores definidos no contrato SVG sem nova requisição. `LineChart`, `PcChart` e `KRelChart` usam bindings nativos de Plotly nos playgrounds `/line`, `/pc` e `/krel`. Composição de figuras, wrappers React e uma suíte de navegador no repositório continuam pendentes.

Na branch `BarCharts`, o primitivo `BarChart` e o preset `HistChart` acrescentam
os playgrounds `/bar` e `/hist`, com exemplos Python e testes entre linguagens.
O HistChart recebe amostras na API Python, calcula bins, contagens, média e
mediana e transporta apenas os resultados. Seu frontend permite ajustes de aparência.
