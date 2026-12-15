# Fixtures de equivalência Python e TypeScript

Esses arquivos são usados pelas duas implementações do avaliador declarativo.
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
