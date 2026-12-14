"""Export a LineChart to PNG and SVG with Plotly and Kaleido."""

import argparse
from pathlib import Path

from lmmp_charts import AxisSpec, LineChart, LineChartConfig, LineSeries


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=Path("dist/line-chart"))
    parser.add_argument("--format", choices=("png", "svg", "both"), default="both")
    args = parser.parse_args()

    chart = LineChart(LineChartConfig(
        series=(
            LineSeries("reference", "Referência", ((0.15, 18), (0.30, 12), (0.45, 8), (0.60, 5), (1, 2))),
            LineSeries("comparison", "Comparação", ((0.15, 24), (0.30, 17), (0.50, 11), (0.70, 7), (1, 3)),
                       color="#A2482C", dash="dash"),
        ),
        x_axis=AxisSpec(title="Saturação"),
        y_axis=AxisSpec(title="Pressão (kPa)"),
    ))
    figure = chart.to_figure()

    args.output_dir.mkdir(parents=True, exist_ok=True)
    formats = ("png", "svg") if args.format == "both" else (args.format,)
    for file_format in formats:
        path = args.output_dir / f"line_chart.{file_format}"
        scale = 2 if file_format == "png" else 1
        figure.write_image(path, width=960, height=600, scale=scale)
        print(path.resolve())


if __name__ == "__main__":
    main()
