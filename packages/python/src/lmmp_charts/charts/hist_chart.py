"""Histogram statistics are calculated in Python; the browser edits style only."""

import json
import math
from typing import Any

import numpy as np
import plotly.graph_objects as go

from lmmp_charts.models.bar import BarChartConfig, BarSeries
from lmmp_charts.models.line import AxisSpec, LINE_DASHES, LineSeries, MAX_POINTS
from lmmp_charts.parametric.plotly.bar import bar_parameters
from lmmp_charts.rendering.plotly.axis import axis_ticks
from lmmp_charts.rendering.plotly.line_builder import _label
from lmmp_charts.rendering.plotly.styles import RENDER_CONFIG

from .bar_chart import BarChart


class HistChart:
    """Aggregate all samples before producing the compact chart payload.

    ``x_range`` defines the histogram range and its visible limits. Samples
    outside that interval are not counted in bins; mean and median always
    describe all supplied samples. ``y_range`` optionally fixes count limits.
    Raw samples and data-editing parameters never enter the browser contract.
    """

    def __init__(self, samples, *, bins: int = 30, x_range: tuple[float, float] | None = None,
                 y_range: tuple[float, float] | None = None, name: str = "Distribuição",
                 color: str | tuple[str, ...] = "#1F77B4", x_title: str = "Diâmetro",
                 y_title: str = "Contagem", mean_name: str = "Média", median_name: str = "Mediana") -> None:
        if not isinstance(bins, int) or isinstance(bins, bool) or not 1 <= bins <= MAX_POINTS:
            raise ValueError(f"Histogram bins must be an integer between 1 and {MAX_POINTS}.")
        if isinstance(samples, (tuple, list)) and any(isinstance(value, (bool, np.bool_)) for value in samples):
            raise ValueError("Samples must be real numbers, not booleans.")
        try:
            raw = np.asarray(samples)
            if raw.ndim != 1 or not raw.size or raw.dtype.kind not in "iuf":
                raise ValueError("Samples must be a nonempty one-dimensional numeric array.")
            values = np.asarray(raw, dtype=float)
        except (TypeError, OverflowError) as error:
            raise ValueError("Samples must be finite real numbers.") from error
        if not np.isfinite(values).all():
            raise ValueError("Samples must be finite real numbers.")
        bounds = AxisSpec(bounds=x_range).bounds if x_range is not None else None
        self._y_range = AxisSpec(bounds=y_range).bounds if y_range is not None else None
        with np.errstate(over="ignore", invalid="ignore"):
            counts, edges = np.histogram(values, bins=bins, range=bounds)
            average, median = float(np.mean(values)), float(np.median(values))
        if (not math.isfinite(average) or not math.isfinite(median)
                or not np.isfinite(edges).all() or not (np.diff(edges) > 0).all()):
            raise ValueError("Histogram statistics and bin edges must be finite and distinct.")
        self._statistics = {"mean": average, "median": median}
        self._names = {"mean": mean_name, "median": median_name}
        for key, label in self._names.items():
            LineSeries(key, label, ((0, 0),))  # Reuse legend-name validation.
        edges = edges.tolist()
        self._bar = BarChart(BarChartConfig(
            series=(BarSeries("distribution", name, counts.tolist(),
                labels=tuple(a / 2 + b / 2 for a, b in zip(edges, edges[1:])), color=color,
                widths=tuple(b - a for a, b in zip(edges, edges[1:]))),),
            x_axis=AxisSpec(title=x_title, show_grid=False, bounds=(edges[0], edges[-1])),
            y_axis=AxisSpec(title=y_title, show_grid=False),
        ))

    def to_figure(self) -> go.Figure:
        figure = self._bar.to_figure()
        figure.update_layout(showlegend=True, shapes=[{
            "templateitemname": key, "name": _label(self._names[key]), "type": "line",
            "xref": "x", "yref": "paper", "x0": value, "x1": value, "y0": 0, "y1": 1,
            "visible": key == "mean", "showlegend": True,
            "line": {"color": "#FF9900", "dash": "dot", "width": 3},
        } for key, value in self._statistics.items()])
        figure.update_traces(marker_line_color="#202020", marker_line_width=1)
        figure.update_xaxes(type="linear", linecolor="#202020", linewidth=2, tickcolor="#202020", tickwidth=2, ticklen=8)
        figure.update_yaxes(type="linear", linecolor="#202020", linewidth=2, tickcolor="#202020", tickwidth=2, ticklen=8)
        if self._y_range is not None:
            figure.update_yaxes(**axis_ticks(AxisSpec(bounds=self._y_range), *self._y_range))
        elif not any(self._bar.model.series[0].values):
            figure.update_yaxes(**axis_ticks(AxisSpec(bounds=(0, 1)), 0, 1))
        return figure

    def generate(self) -> dict[str, Any]:
        payload = json.loads(self.to_figure().to_json(remove_uids=False))
        payload["config"] = dict(RENDER_CONFIG)
        return payload

    def generate_parametric(self) -> dict[str, Any]:
        document = bar_parameters(self._bar.model)
        allowed = {"series.distribution.name", "series.distribution.color", "axes.x.title", "axes.y.title"}
        document["parameters"] = {key: value for key, value in document["parameters"].items() if key in allowed}
        document["bindings"] = [binding for binding in document["bindings"] if binding["parameter"] in allowed]
        document.pop("dataAxes", None)
        document["parameters"].update({
            "histogram.statistic": {"type": "enum", "value": "mean", "options": ["mean", "median"]},
            "histogram.line_color": {"type": "color", "value": "#FF9900"},
            "histogram.line_dash": {"type": "enum", "value": "dot", "options": list(LINE_DASHES)},
            "histogram.mean_name": {"type": "string", "value": self._names["mean"]},
            "histogram.median_name": {"type": "string", "value": self._names["median"]},
        })
        for key in self._statistics:
            document["bindings"].extend([
                {"parameter": "histogram.statistic", "target": {"kind": "shape", "id": key, "field": "visible"},
                 "expression": {"op": "eq", "args": [{"var": "histogram.statistic"}, {"const": key}]}},
                {"parameter": "histogram.line_color", "target": {"kind": "shape", "id": key, "field": "color"}},
                {"parameter": "histogram.line_dash", "target": {"kind": "shape", "id": key, "field": "dash"}},
                {"parameter": f"histogram.{key}_name", "target": {"kind": "shape", "id": key, "field": "name"}},
            ])
        return {**self.generate(), "parametric": document}
