# InterfacialChart

O construtor recebe um `Wettability`, modelo físico que reúne rocha, fluidos
e ângulos e valida suas relações antes da geração do desenho. Esse modelo
pode ser carregado de um dicionário ou arquivo JSON e consultado por
`chart.model`.

Os métodos de saída comuns a este gráfico, ao [LineChart](line_chart.md) e
aos [presets de saturação](saturation_charts.md) são `generate()`,
`generate_parametric()` e `to_figure()`. O uso de um modelo no construtor
atende à configuração deste gráfico. Os presets podem receber seus dados
diretamente e manter os mesmos métodos de saída.

`InterfacialChart` pode entregar uma figura Plotly estática ou um payload
paramétrico. O payload paramétrico contém a figura inicial e as mesmas
expressões, parâmetros e restrições usados pelo contrato SVG. Assim, o
navegador atualiza localmente os parâmetros suportados sem uma nova requisição.

Este gráfico pertence à família `drawingChart`. Seu `parametric.document`
descreve os parâmetros, as expressões geométricas, as restrições e os alvos do
desenho. A família `axisChart`, que inclui `LineChart`, `PcChart` e `KRelChart`,
usa parâmetros e bindings nativos em `parametric`, diretamente. O renderer
reconhece essas estruturas sem um campo obrigatório de categoria.

| Gerador Python | Payload | Acesso aos parâmetros locais |
|---|---|---|
| `InterfacialChart.generate()` | Figura Plotly com `data`, `layout` e `config` | Nenhum. Envie uma nova configuração ao Python para gerar outra figura. |
| `InterfacialChart.generate_parametric()` | Figura Plotly com documento paramétrico | `payload.parametric.document.parameters` |
| `InterfacialChart.to_figure()` | Objeto `plotly.graph_objects.Figure` para inspeção e exportação | Nenhum contrato paramétrico anexado. |
| `rendering.svg.InterfacialBuilder.build(model).to_dict()` | Documento SVG paramétrico | `payload.parameters`, com as mesmas oito chaves do gráfico interfacial |

## Plotly — o navegador atualiza parâmetros permitidos

`generate()` continua retornando o payload Plotly estático `{ data, layout,
config }`, preservando a API existente. Para permitir alterações locais, o
endpoint deve usar `generate_parametric()`, que acrescenta um contrato
`lmmp-parametric-plotly` v1.0.0 com o documento de expressões SVG
`lmmp-parametric-svg` v1.0.0. A geometria e as expressões continuam sendo
definidas no Python; o TypeScript avalia bindings declarativos e converte os
caminhos permitidos para coordenadas dos traces Plotly.
[Implementação da fachada `InterfacialChart`](../../packages/python/src/lmmp_charts/charts/interfacial_chart.py)

```python
from lmmp_charts import InterfacialChart, Wettability

def plotly_payload(config):
    model = Wettability.from_dict(config)
    return InterfacialChart(model).generate_parametric()
```

O payload contém a figura Plotly de 17 traces mais o contrato paramétrico:

```json
{
  "data": [
    {
      "type": "scatter",
      "mode": "lines",
      "x": { "dtype": "f8", "bdata": "..." },
      "y": { "dtype": "f8", "bdata": "..." }
    }
  ],
  "layout": { "width": 850, "height": 1150, "showlegend": false },
  "config": { "displayModeBar": false, "responsive": true },
  "parametric": {
    "format": "lmmp-parametric-plotly",
    "version": "1.0.0",
    "document": {
      "format": "lmmp-parametric-svg",
      "version": "1.0.0",
      "parameters": { "...": "..." },
      "bindings": ["..."],
      "constraints": ["..."],
      "svg": "..."
    }
  }
}
```

As coordenadas iniciais podem vir como arrays tipados codificados em base64 pelo
Plotly.py 6. O renderer os encaminha ao Plotly.js no primeiro desenho; ao
atualizar, os traces geométricos afetados são enviados como arrays JavaScript.
Use uma versão do Plotly.js compatível com a serialização do Plotly.py.
[Figura de referência v5](../../tests/python/fixtures/v5_plotly_reference.json)

### Por que `parametric.document.parameters`

- `parametric` é a extensão opcional da figura Plotly. Seu `format` e sua `version`
  identificam o formato que o `PlotlyRenderer` espera consumir.
- `document` contém o contrato `lmmp-parametric-svg` completo, com seu próprio
  `format` e `version`. Assim, o Plotly reaproveita o documento e o avaliador
  existentes. As definições, as restrições e os bindings viajam juntos.
- `parameters` é a parte desse documento que interessa à GUI para montar e
  preencher os inputs. As expressões em `bindings` referenciam suas chaves.

Um formato com `payload.parameters` também seria viável. No Plotly atual, colocar
essas definições na raiz exigiria reorganizar o contrato ou manter uma segunda
cópia das definições já presentes em `document`. O custo do arranjo atual é o
acesso mais longo e o envio do markup SVG junto com os bindings. Para encurtar o
acesso no código da GUI, leia o mapa uma vez com
`const parameters = payload.parametric.document.parameters`.

### Parâmetros disponíveis sem nova requisição

O `InterfacialChart` expõe oito definições. Use a chave da primeira coluna no
atributo `name` do input e no objeto passado a `updateParameters()`.

| Chave exata do parâmetro | Tipo no payload | Input HTML | Efeito no Plotly |
|---|---|---|---|
| `theta` | `number` (°) | `number` | Interface plana, setor angular, tangentes, menisco e rótulo do ângulo estático. |
| `theta_receding` | `number` (°) | `number` | Linha tracejada, arco e rótulo do ângulo de recuo. |
| `theta_advancing` | `number` (°) | `number` | Linha tracejada, arco e rótulo do ângulo de avanço. |
| `wetting.name` | `string` | `text` | Rótulos do fluido molhante. |
| `wetting.color` | `string` | `color` | Preenchimento das regiões do fluido molhante. |
| `non_wetting.name` | `string` | `text` | Rótulos do fluido não molhante. |
| `non_wetting.color` | `string` | `color` | Preenchimento das regiões do fluido não molhante. |
| `rock.name` | `string` | `text` | Rótulos da rocha. |

Cada entrada contém `type` e `value`. A GUI pode usar `value` para preencher
o input e consultar `min`, `max` e `unit` nos parâmetros angulares. Nomes e
cores são strings. Um `input` do tipo `color` fornece uma cor hexadecimal como
`#4472c4`.

As alterações angulares respeitam `0 <= theta_receding < theta <
theta_advancing < 90` graus, além dos limites numéricos declarados no
documento. Cores continuam sujeitas à allowlist segura do renderer. Parâmetros
fora dessa lista, ou mudanças em propriedades não vinculadas, continuam
exigindo um novo payload do backend.

### Ligar o formulário ao payload

No HTML, cada `name` identifica a chave inteira. `wetting.color` é uma chave
literal e pode ser lida no JavaScript com `parameters["wetting.color"]`.

```html
<label>Ângulo estático <input name="theta" type="number" step="any" required></label>
<label>Cor molhante <input name="wetting.color" type="color"></label>
```

Com o formulário `form`, o elemento `container` e a instância `plotlyJs` da
aplicação, monte a figura pelo endpoint paramétrico do playground e use um mapa
plano para aplicar os valores alterados.

```ts
import {
  PlotlyRenderer,
  type ParametricPlotlyFigurePayload,
  type PlotlyParameterValues,
} from "@lmmp/charts";

async function loadFigure(): Promise<ParametricPlotlyFigurePayload> {
  const response = await fetch("/api/plotly/parametric", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      rock: { name: "Bentheimer" },
      fluids: {
        wetting: { name: "Salmoura", color: "#4472C4" },
        non_wetting: { name: "CO2", color: "#FF0000" },
      },
      angles: { theta: 45, theta_receding: 25, theta_advancing: 75 },
    }),
  });
  if (!response.ok) throw new Error(`Erro ao gerar gráfico (${response.status})`);
  return await response.json();
}

const renderer = new PlotlyRenderer(plotlyJs);
const payload = await loadFigure();
await renderer.mount(container, payload);

const parameters = payload.parametric.document.parameters;
const theta = parameters.theta;
const wettingColor = parameters["wetting.color"];
const thetaInput = form.querySelector<HTMLInputElement>('[name="theta"]');
const colorInput = form.querySelector<HTMLInputElement>('[name="wetting.color"]');
if (!theta || !wettingColor || !thetaInput || !colorInput) {
  throw new Error("O payload e o formulário devem expor theta e wetting.color.");
}
thetaInput.value = String(theta.value);
colorInput.value = String(wettingColor.value);

const aplicarCampos = async () => {
  if (!form.checkValidity()) return;
  const updates: PlotlyParameterValues = {
    theta: thetaInput.valueAsNumber,
    "wetting.color": colorInput.value,
  };
  await renderer.updateParameters(updates);
};
```

`mount()` desenha a figura inicial com `Plotly.newPlot()`. `updateParameters()`
usa as expressões do documento, valida limites e restrições e chama
`Plotly.react()` sem nova requisição. Aguarde cada atualização antes de iniciar
a próxima para que as chamadas sucessivas acumulem os overrides. O playground
chama a lógica de `aplicarCampos()` pelo evento `input`, usa uma fila de
redesenhos e mantém a última figura válida durante edições incompletas.
[Implementação de `PlotlyRenderer`](../../packages/typescript/src/renderers/plotly/PlotlyRenderer.ts) · [Código do playground Plotly](../../examples/standalone/interfacial_plotly_playground/app.js)

## SVG paramétrico — o navegador recalcula os atributos

Para gerar o documento SVG, o endpoint passa o mesmo modelo ao builder de
`lmmp_charts.rendering.svg`. [Builder SVG interfacial](../../packages/python/src/lmmp_charts/rendering/svg/interfacial_builder.py)

```python
from lmmp_charts import Wettability
from lmmp_charts.rendering.svg import InterfacialBuilder

def svg_payload(config):
    model = Wettability.from_dict(config)
    return InterfacialBuilder().build(model).to_dict()
```

O JSON traz `format`, `version`, `svg`, `parameters`, `bindings` e `constraints`.
Este binding diz como montar o texto do elemento `theta-label` a partir do
parâmetro `theta`. [Contrato SVG paramétrico](../specifications/parametric_svg.md)

```json
{
  "target": "theta-label",
  "attribute": "textContent",
  "expression": {
    "op": "concat",
    "args": [{ "const": "θ = " }, { "var": "theta" }, { "const": "°" }]
  }
}
```

No TypeScript, `svgPayload` é o JSON completo recebido do endpoint SVG.
`mount()` valida o documento e monta o SVG sanitizado no elemento `container`.
`update()` recebe os novos valores e reavalia as expressões no navegador, sem
uma nova requisição ao Python. [Implementação de `SvgRenderer`](../../packages/typescript/src/renderers/svg/SvgRenderer.ts)

```ts
import { SvgRenderer } from "@lmmp/charts";

const renderer = new SvgRenderer();
renderer.mount(container, svgPayload);
renderer.update({ theta: 35 });
```

Nesse `update()`, o avaliador verifica `25 < 35 < 75` e calcula os valores dos
bindings. O `SvgRenderer` aplica `θ = 35°` ao texto de `theta-label` e atualiza
os atributos `d` que definem a geometria afetada, como o contorno do setor
angular. [Playground SVG](../../examples/standalone/interfacial_svg_playground/README.md)
