# Validação de PcChart, KRelChart e playgrounds

Branch `poreSimLineCharts`, baseada em `feature/lineChart` (`9ba4e61`).

## Resultados

| Verificação | Resultado |
|---|---|
| TypeScript, `npm test` | 43 testes passaram, incluindo Pc e KRel |
| Playground SVG | 5 testes passaram |
| Servidor dos playgrounds Plotly | 6 testes passaram |
| Build Python, `uv build --offline` | Wheel e distribuição fonte gerados |
| Exemplos Python de Pc e KRel | JSON paramétrico, PNG e SVG estático gerados com Kaleido, Edge e MathJax local |
| Imagens PNG de Pc e KRel | Inspeção visual de curvas, traços, limites, legenda e títulos LaTeX |
| Links locais dos guidelines | Destinos existentes e referências ao nome antigo removidas |

## Suíte Python e comparação com a base

A suíte completa executou 151 testes em uma cópia limpa das mudanças. O
teste `test_meniscus_matches_reference_across_supported_angles` apresentou
seis falhas de subtestes, para os ângulos `10`, `25`, `45`, `55`, `70` e `85`
graus. As diferenças entre os arrays são da ordem de `10⁻¹⁵` e a comparação
desse teste exige igualdade exata.

Uma cópia limpa de `9ba4e61`, executada com o mesmo Python e dependências,
executou 145 testes e reproduziu as mesmas seis falhas. A comparação não
identificou falhas adicionais causadas pelas mudanças desta branch. A
geometria interfacial e o critério de comparação foram preservados.

Na árvore local também existem diretórios legados não versionados,
`packages/python/src/lmmp_charts/backends/` e
`packages/python/src/lmmp_charts/expressions/`. Sua presença provoca duas
falhas adicionais nos testes de arquitetura. Essas falhas não aparecem nas
cópias limpas da base e da branch. Os diretórios locais não foram incluídos
nos commits.
