"""Load a BarChart model and export the same figure used in the playground."""

from pathlib import Path

from lmmp_charts import BarChart, BarChartConfig


def example_chart() -> BarChart:
    # from_json_file normalizes the series and axes into immutable models.
    model = BarChartConfig.from_json_file(Path(__file__).with_name("example.json"))
    return BarChart(model)


if __name__ == "__main__":
    import sys

    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from _shared.export_images import export_chart

    # generate_parametric() supplies the GUI contract. to_figure() supplies
    # the PNG/SVG exports. The shared helper uses these public output methods.
    export_chart(example_chart(), "bar_chart")
