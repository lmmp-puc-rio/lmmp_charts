# Fixtures de equivalência Python e TypeScript

`bar_chart.json`, `bar_horizontal_chart.json` e `hist_chart.json` são figuras paramétricas completas
geradas pelos exemplos Python. Os testes Python verificam a geração desses
documentos, e os testes TypeScript usam os mesmos arquivos para validar
edições locais, paletas, empilhamento, orientação e seleção de média/mediana.

As fixtures de expressões e do SVG são usadas pelas duas implementações do avaliador declarativo.
Os resultados esperados permitem verificar que uma mesma entrada gera as
mesmas saídas nas duas linguagens.

| Arquivo | Uso |
|---|---|
| `expressions.json` | Operações aritméticas, funções, texto, condições e caminhos SVG |
| `interfacial_svg_contract_sample.json` | Documento SVG reduzido com ângulos e propriedades dos fluidos |
| `interfacial_svg_contract_sample_patches.json` | Patches esperados para os valores iniciais e alterados desse documento |
| `interfacial_svg_contract_sample_angle_grid.json` | Patches esperados para várias combinações de ângulos |

O documento reduzido é um exemplo de contrato para os testes e demos de
avaliação paramétrica. A figura interfacial completa é produzida pelo builder
Python. Sua referência visual Plotly fica em
[`tests/python/fixtures/v5_plotly_reference.json`](../../python/fixtures/v5_plotly_reference.json).
