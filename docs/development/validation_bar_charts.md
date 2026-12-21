# Validação de BarChart e HistChart

Branch `BarCharts`, desenvolvida sobre `SaturationLineCharts` (`4d0dc10`).

| Verificação | Resultado |
|---|---|
| TypeScript, `npm test` | 52 testes passaram, incluindo 9 testes de barras e histogramas com figuras geradas pelo Python |
| Testes Python de BarChart e HistChart | 15 testes passaram |
| Servidor dos playgrounds Plotly | 8 testes passaram, cobrindo as novas rotas, o índice e respostas de erro JSON |
| Playground SVG | 5 testes passaram |
| Build Python | Wheel e distribuição fonte gerados com `uv build --offline` |
| Exportação dos exemplos | JSON paramétrico, PNG e SVG estático para os dois gráficos |
| Inspeção visual | Barras laterais, paletas por barra e histograma com média laranja pontilhada |
| Navegador | Orientação vertical/horizontal e inclusão de séries no BarChart; nove controles de aparência no HistChart, sem chamadas adicionais à API |
| Estatísticas | Seleção de média/mediana, cor, traço, títulos e legendas preservam contagens, bins, limites e posições estatísticas |
| Recuperação após erro | Paletas incompatíveis e nomes vazios recebem avisos nos campos; corrigir a entrada permite a próxima atualização |
| Índice e gráficos existentes | Sete links no índice; LineChart, PcChart e KRelChart continuam carregando |
| Inclusão de séries no BarChart | 3 testes do helper passaram, incluindo preservação de valores, validação antes do redesenho e limite de 32 séries |
| Painéis e inclusão no navegador | Recolher/abrir preserva dados; cabeçalhos acompanham nomes; novas séries permanecem editáveis; inclusão preserva eixos e estilos sem requisição adicional |
| Edições concorrentes | Editar um campo durante a inclusão de uma série mantém o valor mais recente após a fila de atualizações |
| Validação visual | 7 testes do helper de erros passaram; junto aos 3 testes de inclusão, são 10 testes dos helpers |
| Erros nos playgrounds | Validação de valores/rótulos, paletas, limites, escalas logarítmicas, fase, nomes, restrições de ângulos e JSON inválido; os dados do HistChart agora são validados exclusivamente no backend |
| Acessibilidade dos erros | Avisos em spans associados a cada input, `aria-invalid`, destaque nos campos e indicador em painéis recolhidos |

Os exemplos de exportação usaram Kaleido, Microsoft Edge e o bundle MathJax
local. Os arquivos gerados ficam em `dist/bar-chart/` e `dist/hist-chart/`.

O exemplo do histograma fornece 2.000 amostras ao `HistChart`, que calcula
30 bins, contagens, média e mediana. Um teste separado fornece 100 mil
amostras e verifica que o payload contém somente os resultados agregados,
com tamanho inferior a 20 KB para 20 bins, sem amostras individuais.

## Suíte completa Python

Uma cópia limpa das mudanças executou 166 testes. Foram reproduzidas as
mesmas seis falhas de subtestes de igualdade exata do menisco interfacial,
nos ângulos `10`, `25`, `45`, `55`, `70` e `85` graus.

Uma cópia limpa de `4d0dc10`, com o mesmo runtime e dependências, executou
151 testes e reproduziu as seis falhas. A comparação não identificou falhas
novas introduzidas pelo BarChart ou pelo HistChart. Os dois diretórios
legados locais mencionados na validação anterior não aparecem nessas
cópias limpas.

As fixtures `bar_chart.json`, `bar_horizontal_chart.json` e `hist_chart.json`
são geradas pelo Python e consumidas pelos testes TypeScript. Assim, os
testes de atualização local usam os mesmos documentos que saem do backend.
As comparações Python também verificam a geração das fixtures vertical e
de histograma.
