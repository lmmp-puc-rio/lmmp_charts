"""Export a chart's parametric Plotly payload and static images."""

import argparse
import json
from pathlib import Path
from typing import Any, Protocol

import plotly.graph_objects as go
import plotly.io as pio


class ExportableChart(Protocol):
    def generate_parametric(self) -> dict[str, Any]: ...

    def to_figure(self) -> go.Figure: ...


def export_chart(chart: ExportableChart, name: str) -> None:
    parser = argparse.ArgumentParser(description=f"Export {name} as Plotly JSON, PNG and SVG.")
    parser.add_argument("--output-dir", type=Path, default=Path("dist") / name.replace("_", "-"))
    parser.add_argument("--format", choices=("png", "svg", "both"), default="both")
    parser.add_argument("--mathjax", type=Path, help="Local MathJax tex-svg.js for the LaTeX labels.")
    args = parser.parse_args()
    if args.mathjax is not None:
        if not args.mathjax.is_file():
            parser.error("--mathjax must point to a MathJax JavaScript bundle")
        pio.defaults.mathjax = args.mathjax.resolve().as_uri()

    args.output_dir.mkdir(parents=True, exist_ok=True)
    payload_path = args.output_dir / f"{name}.json"
    payload_path.write_text(json.dumps(chart.generate_parametric(), ensure_ascii=False, allow_nan=False, indent=2),
                            encoding="utf-8")
    print(payload_path.resolve(), flush=True)

    figure = chart.to_figure()
    formats = ("png", "svg") if args.format == "both" else (args.format,)
    for extension in formats:
        scale = 2 if extension == "png" else 1
        image = args.output_dir / f"{name}.{extension}"
        figure.write_image(image, width=960, height=600, scale=scale)
        print(image.resolve(), flush=True)
