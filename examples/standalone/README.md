# Exemplos standalone

Cada playground possui sua própria pasta com a página, a configuração inicial
em `example.json` e as instruções de uso. Os gráficos com eixos também incluem
`backend.py` para geração do payload e exportação de imagens a partir dessa
mesma configuração.

| Pasta | Gráfico | Rota |
|---|---|---|
| [bar_chart_playground](bar_chart_playground/README.md) | Barras agrupadas/empilhadas e cores por barra | `/bar` |
| [hist_chart_playground](hist_chart_playground/README.md) | Distribuição calculada no Python com seleção de média/mediana | `/hist` |
| [line_chart_playground](line_chart_playground/README.md) | Séries em linha e configuração dos eixos | `/line` |
| [pc_chart_playground](pc_chart_playground/README.md) | Pressão capilar | `/pc` |
| [krel_chart_playground](krel_chart_playground/README.md) | Permeabilidade relativa | `/krel` |
| [interfacial_plotly_playground](interfacial_plotly_playground/README.md) | Diagrama interfacial Plotly | `/interfacial/plotly` |
| [interfacial_svg_playground](interfacial_svg_playground/README.md) | Diagrama interfacial SVG | `/interfacial/svg` |

## Iniciar os playgrounds Plotly

Execute na raiz do repositório.

```sh
npm --prefix packages/typescript install
npm --prefix packages/typescript run build
uv run --with ./packages/python python examples/standalone/server.py --port 8769
```

Abra [http://127.0.0.1:8769](http://127.0.0.1:8769) para acessar o índice de todos os playgrounds.
O diretório `_shared/` contém o servidor HTTP, o formulário JavaScript, o CSS
e a função de exportação de imagens. Os gráficos com eixos usam esse mesmo código
para renderizar os parâmetros enviados pelo Python.

## Mensagens de validação

Os sete playgrounds exibem mensagens em `<span>` junto aos campos inválidos.
Quando duas entradas são incompatíveis, ambas são destacadas com suas
quantidades atuais, como `4 valores e 3 categorias`. Também são identificados rótulos
repetidos, paletas incompatíveis, números inválidos, campos obrigatórios,
limites dos eixos e escalas logarítmicas.

No HistChart, dados, bins e estatísticas são validados na API Python.
O formulário local valida apenas os controles de aparência disponíveis.

Painéis de séries recolhidos indicam a quantidade de campos com erro.
A última figura válida continua visível, e corrigir os valores remove as
mensagens automaticamente. Nos desenhos interfaciais, as restrições dos
ângulos são avaliadas a partir do próprio contrato enviado pelo Python.

O módulo compartilhado [`_shared/form_errors.mjs`](_shared/form_errors.mjs)
associa os avisos aos inputs com `aria-describedby` e `aria-invalid`.
A validação visual complementa a validação final dos renderers.
Para executar os testes dos helpers dos playgrounds:

```sh
node --test examples/standalone/_shared/test_form_errors.mjs examples/standalone/bar_chart_playground/test_series.mjs
```
