# Playground interfacial Plotly

O playground usa a configuração local de [example.json](example.json),
renderiza duas figuras com `PlotlyRenderer` e permite comparar a atualização
local com a regeneração pelo Python.

## Executar

Na raiz do repositório, compile o pacote TypeScript e inicie o servidor local.

```sh
npm --prefix packages/typescript install
npm --prefix packages/typescript run build
uv run --with ./packages/python python examples/standalone/interfacial_plotly_playground/server.py
```

Abra [http://127.0.0.1:8767/interfacial/plotly](http://127.0.0.1:8767/interfacial/plotly).
A raiz do servidor contém o índice dos playgrounds. Se a porta estiver ocupada,
inicie o servidor com `--port 8768`. Em um ambiente que já tenha as dependências
Python instaladas, execute diretamente `python examples/standalone/interfacial_plotly_playground/server.py`.
O servidor usa o Plotly.js distribuído com o pacote Python `plotly` e pode rodar
offline após a instalação das dependências.

## Comparar os fluxos

1. Edite os ângulos, os nomes ou as cores. A figura da esquerda se atualiza
   à medida que você edita, sem requisição. Ela usa `updateParameters()` com
   os bindings de `generate_parametric()` carregados na abertura da página.
   Se os campos estiverem incompletos ou inválidos, ela mantém o último desenho válido.
2. Com os mesmos valores, clique em **Gerar no Python**. A figura da direita
   recebe o resultado de `InterfacialChart.generate()` via `PlotlyRenderer.update()`.
3. Use **Restaurar exemplo** para repor os valores e as duas figuras iniciais.

Para conferir o sentido dos arcos, use, por exemplo, `36°` de recuo, `67°`
de ângulo estático e `75°` de avanço. Clique em **Gerar no Python** para
comparar as duas figuras com a mesma configuração.

## Conectar os inputs à figura

O [HTML](index.html) usa o `name` de cada input para identificar uma chave de
`payload.parametric.document.parameters`. O [módulo do playground](app.js)
preenche os campos com os valores iniciais do payload, lê as alterações e chama
`PlotlyRenderer.updateParameters()` a cada edição válida. O [guia do InterfacialChart](../../../docs/guidelines/interfacial_chart.md#parâmetros-disponíveis-sem-nova-requisição)
lista as chaves, os tipos e os efeitos de cada parâmetro na figura.

## Testes do servidor

Após compilar o TypeScript, execute na raiz do repositório.

```sh
uv run --with ./packages/python python -m unittest discover -s examples/standalone/interfacial_plotly_playground -p 'test_*.py'
```
