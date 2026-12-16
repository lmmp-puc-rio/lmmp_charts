# Estrutura de pastas e responsabilidades

Arquitetura aprovada em 2026-11-10; sem camada intermediária `scene/`.
Pastas marcadas como planejadas descrevem destinos futuros e não implicam APIs implementadas.

```text
lmmp_charts/
├── docs/
│   ├── architecture/       # Estrutura e decisões
│   ├── specifications/     # Contratos de dados e representações
│   └── development/        # Continuidade, testes e etapas seguintes
├── packages/
│   ├── python/
│   │   ├── pyproject.toml   # Build do pacote lmmp-charts com uv
│   │   └── src/lmmp_charts/
│   │       ├── models/      # Modelos e validações de domínio
│   │       ├── geometry/    # Geometria científica independente de renderizador
│   │       │   ├── curves.py      # Operações matemáticas para curvas
│   │       │   ├── rectangle.py   # Primitiva Rectangle
│   │       │   ├── triangle.py    # Primitiva Triangle
│   │       │   └── interfacial.py # Cálculo de regiões e meniscos
│   │       ├── charts/      # API pública e coordenação, ex.: InterfacialChart
│   │       ├── parametric/
│   │       │   ├── expressions/ # Avaliação declarativa compartilhável
│   │       │   ├── svg/         # Documento, validação e bindings SVG
│   │       │   └── plotly/      # Bindings paramétricos PLANEJADOS
│   │       └── rendering/
│   │           ├── plotly/
│   │           │   ├── interfacial_builder.py # Composição da figura Plotly
│   │           │   ├── flat_interface.py      # Interface plana
│   │           │   └── corner_interface.py     # Interface no canto
│   │           └── svg/     # Builder SVG interfacial paramétrico
│   └── typescript/
│       ├── package.json    # Pacote npm @lmmp/charts
│       └── src/
│           ├── types/      # Tipos dos contratos e payloads
│           ├── parametric/
│           │   ├── expressions/ # Avaliador equivalente ao Python
│           │   ├── svg/         # Validação e cálculo de patches SVG
│           │   └── plotly/      # Contrato nativo de bindings Plotly (futuro)
│           ├── renderers/
│           │   ├── plotly/  # PlotlyRenderer: exibição/atualização do payload Python
│           │   └── svg/     # Sanitização e atualização SVG segura
│           └── react/      # Wrappers React PLANEJADOS
├── tests/
│   ├── python/              # Testes unitários da biblioteca Python
│   ├── integration/         # Fixtures de paridade entre linguagens
│   └── renderer/            # Testes de integração/browser
└── examples/                # Exemplos e playground local
```

## Responsabilidades e fluxos

- `models/` valida configurações científicas; `geometry/` calcula coordenadas sem dependência de renderizador.
- `charts/` expõe a API pública e coordena as partes do gráfico sem absorver as implementações específicas de tecnologia.
- Em Python, `rendering/<technology>/` produz a representação inicial. O fluxo Plotly implementado é `models` + `geometry` -> `charts/InterfacialChart` -> `rendering/plotly` -> payload Plotly.
- `geometry/Rectangle`, `geometry/Triangle` e `geometry/CurveGeometry` são componentes geométricos sem conhecimento de gráficos específicos. `geometry/InterfacialGeometry` compõe essas primitivas para calcular as regiões e curvas interfaciais.
- `rendering/svg/InterfacialBuilder` usa `geometry/` para gerar o diagrama v5 completo como `ParametricSvgDocument`, com bindings para ângulos, cores e textos. Ele não sanitiza markup para inserção no DOM.
- `parametric/expressions/` avalia a gramática declarativa compartilhada. O consumidor SVG e a atualização local Plotly usam as expressões do documento SVG atual; isso não implementa um contrato nativo de bindings em `parametric/plotly/`.
- `parametric/svg/` contém o documento versionado `lmmp-parametric-svg` e calcula patches SVG; isso não sanitiza nem insere markup no DOM.
- `parametric/plotly/` continua reservado para um contrato nativo futuro que defina bindings diretamente em `data`/`layout`.
- `renderers/plotly/PlotlyRenderer` valida o payload `{ data, layout, config }` e delega a exibição ao Plotly.js injetado. Com `generate_parametric()`, `updateParameters()` avalia o documento SVG anexado, mapeia apenas os targets aprovados para traces/annotations Plotly e redesenha localmente sem calcular fórmulas científicas no TypeScript.
- `renderers/svg/SvgRenderer` recria no DOM somente elementos e atributos allowlisted, valida os patches e aplica atualizações sem duplicar fórmulas científicas específicas. Não insira diretamente o markup transportado no DOM.
- No TypeScript, `renderers/<technology>/` exibe/atualiza no navegador; não duplica fórmulas científicas específicas.

## Backend Python Plotly

O diagrama abaixo representa as relações entre os modelos, a geometria
interfacial, o rendering Plotly e a façade pública. A legenda está incorporada
ao próprio diagrama. O arquivo-fonte editável está em
[`diagrams/python_plotly_dependencies.mmd`](diagrams/python_plotly_dependencies.mmd).

![Dependências do backend Python Plotly](diagrams/python_plotly_dependencies.svg)

### Backend Python SVG

O diagrama SVG detalha como o `rendering/svg/InterfacialBuilder` consome o
modelo de molhabilidade e a geometria compartilhada, cria expressões
declarativas e entrega um `ParametricSvgDocument`. O arquivo-fonte editável
está em
[`diagrams/python_svg_dependencies.mmd`](diagrams/python_svg_dependencies.mmd).

![Dependências do backend Python SVG](diagrams/python_svg_dependencies.svg)

## Pacote TypeScript

O SVG paramétrico recebido do Python traz o desenho inicial e expressões
declarativas em `bindings` e `constraints`. Ao mudar `theta`, por exemplo,
`SvgRenderer.update()` chama `evaluateBindings()` em `parametric/svg/document.ts`.
Esse módulo valida os valores, usa `parametric/expressions/evaluator.ts` para
verificar as restrições e calcular os bindings, e devolve patches como
`{ target: "theta-sector", attribute: "d", value: "…" }`. O `SvgRenderer`
valida e aplica esses patches ao DOM sanitizado. Assim, as fórmulas descritas
pelo Python podem ser reavaliadas no navegador a cada mudança de parâmetro.

O `PlotlyRenderer` recebe `{ data, layout, config }` e delega ao Plotly.js
injetado pela aplicação. Para atualizações locais, `generate_parametric()`
anexa o contrato SVG; o renderer reaproveita seus parâmetros, expressões e
restrições e mapeia os bindings para os traces/annotations allowlisted. O
arquivo-fonte editável está em
[`diagrams/typescript_dependencies.mmd`](diagrams/typescript_dependencies.mmd).

![Dependências do pacote TypeScript](diagrams/typescript_dependencies.svg)

## Design dos Builders

- `charts/interfacial_chart.py` define `InterfacialChart`, interface pública e coordenação.
- `rendering/plotly/interfacial_builder.py` define `InterfacialBuilder`, que constrói a representação Plotly usando a geometria compartilhada.
- Os renderers Plotly ficam em módulos nomeados pelo componente físico representado (`flat_interface.py` e `corner_interface.py`), não pelas primitivas geométricas usadas no cálculo.
- `rendering/svg/interfacial_builder.py` define um `InterfacialBuilder` separado no namespace SVG; ele produz um documento paramétrico sem alterar a saída Plotly padrão.
- Primitivas compartilhadas são preferíveis quando úteis. Não introduzir `scene/` sem decisão explícita.
