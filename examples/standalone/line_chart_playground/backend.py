"""Generate the LineChart playground payload and export PNG and SVG."""

from pathlib import Path

from lmmp_charts import LineChart, LineChartConfig


def example_chart() -> LineChart:
    model = LineChartConfig.from_json_file(Path(__file__).with_name("example.json"))
    return LineChart(model)


if __name__ == "__main__":
    import sys

    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from _shared.export_images import export_chart

    export_chart(example_chart(), "line_chart")
