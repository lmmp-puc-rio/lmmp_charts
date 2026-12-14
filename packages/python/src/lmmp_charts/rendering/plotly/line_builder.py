"""Build the initial Plotly figure for an ordered set of line series."""

import html
import json
from typing import Any

import plotly.graph_objects as go

from lmmp_charts.models.line import AxisSpec, LineChartConfig

from .axis import axis_ticks, grid_color
from .legend import legend_layout
from .styles import RENDER_CONFIG


def _label(text: str) -> str:
    if len(text) > 2 and text.startswith("$") and text.endswith("$"):
        # Preserve TeX alignment and primes while escaping literal angle brackets.
        return text.replace("<", "&lt;").replace(">", "&gt;")
    return html.escape(text)


def axis_layout(axis: AxisSpec, low: float, high: float) -> dict[str, Any]:
    return {
        "title": {"text": _label(axis.title), "standoff": 12},
        "type": axis.scale,
        **axis_ticks(axis, low, high),
        "automargin": True,
        "showline": True,
        "linecolor": "#454545",
        "linewidth": 1,
        "mirror": "allticks",
        "ticks": "inside",
        "tickcolor": "#555555",
        "ticklen": 5,
        "showgrid": axis.show_grid,
        "gridcolor": grid_color(axis.grid_color, axis.grid_opacity),
        "zeroline": False,
        "minor": {
            "showgrid": axis.show_grid,
            "gridcolor": grid_color(axis.grid_color, axis.grid_opacity * 0.6),
            "griddash": "dot",
            "ticks": "inside",
            "tickcolor": "#666666",
            "ticklen": 2,
        },
    }


class LineBuilder:
    def build(self, model: LineChartConfig) -> go.Figure:
        traces = []
        for series in model.series:
            x, y = zip(*series.points, strict=True)
            traces.append(go.Scatter(
                uid=series.id, x=list(x), y=list(y), mode="lines",
                name=_label(series.name), line={"color": series.color, "dash": series.dash},
            ))
        figure = go.Figure(data=traces)
        x_min, x_max = min(min(trace.x) for trace in traces), max(max(trace.x) for trace in traces)
        y_min, y_max = min(min(trace.y) for trace in traces), max(max(trace.y) for trace in traces)
        figure.update_layout(
            template="none",
            xaxis=axis_layout(model.x_axis, x_min, x_max),
            yaxis=axis_layout(model.y_axis, y_min, y_max),
            paper_bgcolor="#FFFFFF",
            plot_bgcolor="#FFFFFF",
            font={"family": "Arial, sans-serif", "color": "#303030"},
            margin={"l": 68, "r": 26, "t": 20, "b": 64},
            showlegend=True,
            legend=legend_layout(model),
        )
        return figure

    def to_payload(self, model: LineChartConfig) -> dict[str, Any]:
        payload = json.loads(self.build(model).to_json(remove_uids=False))
        payload["config"] = dict(RENDER_CONFIG)
        return payload
