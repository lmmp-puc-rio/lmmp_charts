"""Example backend for relative permeability of water and oil."""

import json
from pathlib import Path

from lmmp_charts import KRelChart, LineSeries


def example_chart() -> KRelChart:
    config = json.loads(Path(__file__).with_name("example.json").read_text(encoding="utf-8"))
    series = tuple(LineSeries.from_dict(values) for values in config["series"])
    return KRelChart(series, phase=config["phase"])


if __name__ == "__main__":
    import sys

    # The shared export helper is next to the chart folders.
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from _shared.export_images import export_chart

    export_chart(example_chart(), "krel_chart")
