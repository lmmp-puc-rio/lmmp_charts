"""Declare the editable series and axes of a line figure."""

from typing import Any

from lmmp_charts.models.line import AXIS_DIRECTIONS, AXIS_SCALES, LEGEND_POSITIONS, LINE_DASHES, LineChartConfig


def line_parameters(model: LineChartConfig) -> dict[str, Any]:
    parameters: dict[str, Any] = {}
    bindings = []
    for series in model.series:
        fields = {
            "points": {"type": "points", "value": [list(point) for point in series.points]},
            "name": {"type": "string", "value": series.name},
            "color": {"type": "color", "value": series.color},
            "dash": {"type": "enum", "value": series.dash, "options": list(LINE_DASHES)},
        }
        for field, definition in fields.items():
            key = f"series.{series.id}.{field}"
            parameters[key] = definition
            bindings.append({"parameter": key, "target": {"kind": "series", "id": series.id, "field": field}})
    for identifier, axis in (("x", model.x_axis), ("y", model.y_axis)):
        fields = {
            "title": {"type": "string", "value": axis.title},
            "scale": {"type": "enum", "value": axis.scale, "options": list(AXIS_SCALES)},
            "direction": {"type": "enum", "value": axis.direction, "options": list(AXIS_DIRECTIONS)},
            "show_grid": {"type": "boolean", "value": axis.show_grid},
            "grid_color": {"type": "color", "value": axis.grid_color},
            "grid_opacity": {"type": "number", "value": float(axis.grid_opacity)},
        }
        for field, definition in fields.items():
            key = f"axes.{identifier}.{field}"
            parameters[key] = definition
            target = {"kind": "axis", "id": identifier, "field": field}
            if field == "direction":
                target["range"] = "data"
            bindings.append({"parameter": key, "target": target})
    parameters["legend.position"] = {"type": "enum", "value": model.legend_position, "options": list(LEGEND_POSITIONS)}
    bindings.append({"parameter": "legend.position", "target": {"kind": "legend", "id": "legend", "field": "position"}})
    return {
        "format": "lmmp-parametric-plotly", "version": "1.0.0",
        "parameters": parameters, "bindings": bindings,
    }
