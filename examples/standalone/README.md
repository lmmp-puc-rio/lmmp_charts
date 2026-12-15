# Exemplos standalone

Cada playground possui sua própria pasta com a página, a configuração inicial
em `example.json` e as instruções de uso. Os gráficos de linha também incluem
`backend.py` para geração do payload e exportação de imagens a partir dessa
mesma configuração.

| Pasta | Gráfico | Rota |
|---|---|---|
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
e a função de exportação de imagens. Os três gráficos usam esse mesmo código
para renderizar os parâmetros enviados pelo Python.
