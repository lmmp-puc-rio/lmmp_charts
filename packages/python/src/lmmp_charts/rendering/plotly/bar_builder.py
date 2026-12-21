"""Build bar figures using the same Cartesian styling as LineChart."""

import json
from typing import Any

import plotly.graph_objects as go

from lmmp_charts.models.bar import BarChartConfig
from lmmp_charts.models.line import AxisSpec, LineChartConfig, LineSeries

from .line_builder import _label, axis_layout
from .legend import legend_layout
from .styles import RENDER_CONFIG


def bar_extents(model: BarChartConfig) -> tuple[float, float, float, float]:
    """Include complete bar widths, zero baselines and stacked totals."""
    positions = sorted({value for series in model.series for value in series.positions}) if not model.categorical else []
    step = min((b - a for a, b in zip(positions, positions[1:])), default=1.0)
    left, right = [], []
    positive, negative = {}, {}
    for series in model.series:
        for index, (position, value) in enumerate(zip(series.positions, series.values)):
            if not model.categorical:
                width = series.widths[index] if series.widths is not None else step
                left.append(position - width / 2)
                right.append(position + width / 2)
            totals = positive if value >= 0 else negative
            totals[position] = totals.get(position, 0.0) + value
    ys = [value for series in model.series for value in series.values]
    if model.mode != "group":
        ys.extend(positive.values())
        ys.extend(negative.values())
    if model.y_axis.scale != "log":
        ys.append(0.0)
    if model.categorical:
        return 0, 1, min(ys), max(ys)
    if model.x_axis.scale == "log":
        left = [value for value in left if value > 0] or positions
    return min(left), max(right), min(ys), max(ys)


class BarBuilder:
    def build(self, model: BarChartConfig) -> go.Figure:
        traces = [go.Bar(
            uid=series.id, name=_label(series.name),
            orientation=model.orientation,
            x=[_label(value) if isinstance(value, str) else value for value in series.positions] if model.orientation == "v" else list(series.values),
            y=list(series.values) if model.orientation == "v" else [_label(value) if isinstance(value, str) else value for value in series.positions],
            marker={"color": series.color if isinstance(series.color, str) else list(series.color),
                    "line": {"color": "#303030", "width": 0.8}},
            **({"width": list(series.widths)} if series.widths is not None else {}),
        ) for series in model.series]
        x_low, x_high, y_low, y_high = bar_extents(model)
        x_axis = axis_layout(model.x_axis, x_low, x_high)
        if model.categorical:
            categories = list(dict.fromkeys(_label(value) for series in model.series for value in series.positions))
            x_axis.update(type="category", categoryorder="array", categoryarray=categories,
                          tickvals=categories, ticktext=categories, range=[-0.5, len(categories) - 0.5])
            if model.x_axis.direction == "descending":
                x_axis["range"].reverse()
        # Reuse the legend heuristic on bar tops, with categorical labels mapped
        # to stable display positions. No line traces are added to the figure.
        labels = list(dict.fromkeys(value for series in model.series for value in series.positions))
        category_positions = {label: index + 1 for index, label in enumerate(labels)}
        legend_series = tuple(LineSeries(series.id, series.name, tuple(
            ((category_positions[x] if model.categorical else x, y) if model.orientation == "v" else
             (y, category_positions[x] if model.categorical else x))
            for x, y in zip(series.positions, series.values)
        )) for series in model.series)
        logical_axes = (model.x_axis, model.y_axis) if model.orientation == "v" else (model.y_axis, model.x_axis)
        legend_model = LineChartConfig(legend_series,
            AxisSpec(scale=logical_axes[0].scale, direction=logical_axes[0].direction),
            AxisSpec(scale=logical_axes[1].scale, direction=logical_axes[1].direction),
            legend_position=model.legend_position)
        y_axis = axis_layout(model.y_axis, y_low, y_high)
        if model.orientation == "h":
            x_axis, y_axis = y_axis, x_axis
        return go.Figure(data=traces, layout={
            "template": "none", "xaxis": x_axis, "yaxis": y_axis,
            "paper_bgcolor": "#FFFFFF", "plot_bgcolor": "#FFFFFF",
            "font": {"family": "Arial, sans-serif", "color": "#303030"},
            "margin": {"l": 68, "r": 26, "t": 20, "b": 64},
            "barmode": model.mode, "bargap": model.gap, "bargroupgap": model.group_gap,
            "showlegend": True, "legend": legend_layout(legend_model),
        })

    def to_payload(self, model: BarChartConfig) -> dict[str, Any]:
        payload = json.loads(self.build(model).to_json(remove_uids=False))
        payload["config"] = dict(RENDER_CONFIG)
        return payload
