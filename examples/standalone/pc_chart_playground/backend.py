"""Example backend for capillary pressure versus water saturation."""

import json
from pathlib import Path

from lmmp_charts import PcChart


def example_chart() -> PcChart:
    config = json.loads(Path(__file__).with_name("example.json").read_text(encoding="utf-8"))
    return PcChart(**config)


if __name__ == "__main__":
    import sys

    # The shared export helper is next to the chart folders.
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from _shared.export_images import export_chart

    export_chart(example_chart(), "pc_chart")
