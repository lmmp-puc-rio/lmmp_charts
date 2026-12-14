"""Serve the interfacial Plotly playground on localhost."""

from __future__ import annotations

import argparse
import json
import sys
from functools import cache
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from plotly.offline import get_plotlyjs

EXAMPLE_ROOT = Path(__file__).resolve().parent
REPOSITORY_ROOT = EXAMPLE_ROOT.parents[2]
PYTHON_SOURCE = REPOSITORY_ROOT / "packages" / "python" / "src"
if str(PYTHON_SOURCE) not in sys.path:
    sys.path.insert(0, str(PYTHON_SOURCE))

from lmmp_charts import InterfacialChart, LineChart, LineChartConfig, Wettability  # noqa: E402

CONFIG_PATH = REPOSITORY_ROOT / "examples" / "interface_config.json"
LINE_ROOT = EXAMPLE_ROOT.parent / "line_chart_playground"
TYPESCRIPT_DIST = REPOSITORY_ROOT / "packages" / "typescript" / "dist"
MATHJAX_BUNDLE = TYPESCRIPT_DIST.parent / "node_modules" / "mathjax" / "es5" / "tex-svg.js"
MAX_BODY_BYTES = 64 * 1024
JAVASCRIPT = "application/javascript; charset=utf-8"
JSON = "application/json; charset=utf-8"


@cache
def plotly_bundle() -> bytes:
    """Serve the Plotly.js release bundled with the Python dependency."""
    return get_plotlyjs().encode("utf-8")


def reject_nonfinite_constant(value: str) -> None:
    raise ValueError(f"Invalid JSON numeric constant: {value}")


class PlaygroundHandler(BaseHTTPRequestHandler):
    """Serve /api/plotly via generate() and /api/plotly/parametric via generate_parametric()."""

    def _respond(self, status: int, data: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def _json(self, status: int, body: dict) -> None:
        data = json.dumps(body, ensure_ascii=False, allow_nan=False).encode("utf-8")
        self._respond(status, data, JSON)

    def do_GET(self) -> None:  # noqa: N802
        path = urlsplit(self.path).path
        assets = {
            "/": (EXAMPLE_ROOT / "index.html", "text/html; charset=utf-8"),
            "/app.js": (EXAMPLE_ROOT / "app.js", JAVASCRIPT),
            "/api/example": (CONFIG_PATH, JSON),
            "/line": (LINE_ROOT / "index.html", "text/html; charset=utf-8"),
            "/line/": (LINE_ROOT / "index.html", "text/html; charset=utf-8"),
            "/line/app.js": (LINE_ROOT / "app.js", JAVASCRIPT),
        }
        if path == "/api/line/parametric":
            model = LineChartConfig.from_json_file(LINE_ROOT / "example.json")
            self._json(200, LineChart(model).generate_parametric())
            return
        if path == "/vendor/plotly.js":
            self._respond(200, plotly_bundle(), JAVASCRIPT)
            return
        if path == "/vendor/mathjax.js":
            if not MATHJAX_BUNDLE.is_file():
                self._json(404, {"error": "Instale o MathJax com npm --prefix packages/typescript install."})
                return
            self._respond(200, MATHJAX_BUNDLE.read_bytes(), JAVASCRIPT)
            return
        if path.startswith("/typescript/"):
            relative = unquote(path.removeprefix("/typescript/"))
            file_path = (TYPESCRIPT_DIST / relative).resolve()
            if (file_path.is_relative_to(TYPESCRIPT_DIST.resolve())
                    and file_path.suffix == ".js" and file_path.is_file()):
                self._respond(200, file_path.read_bytes(), JAVASCRIPT)
                return
        if path in assets:
            file_path, content_type = assets[path]
            self._respond(200, file_path.read_bytes(), content_type)
            return
        self._json(404, {"error": "Recurso não encontrado."})

    def do_POST(self) -> None:  # noqa: N802
        path = urlsplit(self.path).path
        if path not in {"/api/plotly", "/api/plotly/parametric"}:
            self._json(404, {"error": "Recurso não encontrado."})
            return
        if self.headers.get_content_type() != "application/json":
            self._json(415, {"error": "Envie a configuração como application/json."})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._json(400, {"error": "Tamanho do corpo inválido."})
            return
        if not 0 < length <= MAX_BODY_BYTES:
            self._json(413, {"error": "O corpo deve ter entre 1 e 65536 bytes."})
            return
        try:
            config = json.loads(
                self.rfile.read(length).decode("utf-8"),
                parse_constant=reject_nonfinite_constant,
            )
        except ValueError:
            self._json(400, {"error": "Configuração JSON inválida."})
            return
        try:
            chart = InterfacialChart(Wettability.from_dict(config))
            payload = chart.generate_parametric() if path.endswith("/parametric") else chart.generate()
        except (ValueError, TypeError) as error:
            self._json(422, {"error": str(error)})
            return
        self._json(200, payload)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8767)
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("a porta deve estar entre 1 e 65535")
    if not (TYPESCRIPT_DIST / "renderers" / "plotly" / "PlotlyRenderer.js").is_file():
        parser.exit(1, "Compile o TypeScript com npm --prefix packages/typescript run build.\n")
    with ThreadingHTTPServer(("127.0.0.1", args.port), PlaygroundHandler) as server:
        print(f"LMMP Charts Plotly playground: http://127.0.0.1:{args.port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
