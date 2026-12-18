"""Pass raw samples to lmmp_charts; send only the resulting figure to the UI."""

import json
from pathlib import Path

import numpy as np

from lmmp_charts import HistChart


def chart_from_samples(samples: np.ndarray, *, bins: int = 30,
                       x_range: tuple[float, float] | None = None,
                       y_range: tuple[float, float] | None = None,
                       y_title: str = "Contagem de poros") -> HistChart:
    """The library calculates bins, counts, mean and median in Python.

    No raw sample is sent in generate_parametric(). Frontend parameters
    expose only appearance, titles, legend names and the statistic choice.
    """
    return HistChart(samples, bins=bins, x_range=x_range, y_range=y_range,
                     x_title=r"$d\,[\mu\mathrm{m}]$", y_title=y_title)


def example_chart() -> HistChart:
    # This file is backend input. It is never served as a frontend parameter map.
    config = json.loads(Path(__file__).with_name("example.json").read_text(encoding="utf-8"))
    return HistChart(**config)


if __name__ == "__main__":
    import sys

    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from _shared.export_images import export_chart

    export_chart(example_chart(), "hist_chart")
