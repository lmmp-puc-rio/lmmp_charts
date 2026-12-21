"""Declare the editable series and axes of a line figure."""

from typing import Any

from lmmp_charts.models.line import LINE_DASHES, LineChartConfig

from .axes import axis_parameters


def line_parameters(model: LineChartConfig) -> dict[str, Any]:
    parameters: dict[str, Any] = {}
    bindings = []
    bounds = {axis: list(spec.bounds) for axis, spec in (("x", model.x_axis), ("y", model.y_axis))
              if spec.bounds is not None}
    for series in model.series:
        points: dict[str, Any] = {"type": "points", "value": [list(point) for point in series.points]}
        if bounds:
            points["bounds"] = bounds.copy()
        fields = {
            "points": points,
            "name": {"type": "string", "value": series.name},
            "color": {"type": "color", "value": series.color},
            "dash": {"type": "enum", "value": series.dash, "options": list(LINE_DASHES)},
        }
        for field, definition in fields.items():
            key = f"series.{series.id}.{field}"
            parameters[key] = definition
            bindings.append({"parameter": key, "target": {"kind": "series", "id": series.id, "field": field}})
    axes = axis_parameters(model.x_axis, model.y_axis, model.legend_position)
    parameters.update(axes["parameters"])
    bindings.extend(axes["bindings"])
    return {
        "format": "lmmp-parametric-plotly", "version": "1.0.0",
        "parameters": parameters, "bindings": bindings,
    }
