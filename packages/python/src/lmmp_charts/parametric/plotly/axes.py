"""Native bindings shared by Cartesian chart primitives."""

from typing import Any

from lmmp_charts.models.line import AXIS_DIRECTIONS, AXIS_SCALES, LEGEND_POSITIONS, AxisSpec


def axis_parameters(x_axis: AxisSpec, y_axis: AxisSpec, legend_position: str) -> dict[str, Any]:
    parameters, bindings = {}, []
    for identifier, axis in (("x", x_axis), ("y", y_axis)):
        fields = {
            "title": {"type": "string", "value": axis.title},
            "scale": {"type": "enum", "value": axis.scale, "options": list(AXIS_SCALES)},
            "direction": {"type": "enum", "value": axis.direction, "options": list(AXIS_DIRECTIONS)},
            "show_grid": {"type": "boolean", "value": axis.show_grid},
            "grid_color": {"type": "color", "value": axis.grid_color},
            "grid_opacity": {"type": "number", "value": float(axis.grid_opacity)},
        }
        if axis.bounds is not None:
            del fields["scale"], fields["direction"]
        for field, definition in fields.items():
            key = f"axes.{identifier}.{field}"
            parameters[key] = definition
            target = {"kind": "axis", "id": identifier, "field": field}
            if field == "direction":
                target["range"] = "data"
            bindings.append({"parameter": key, "target": target})
    parameters["legend.position"] = {"type": "enum", "value": legend_position, "options": list(LEGEND_POSITIONS)}
    bindings.append({"parameter": "legend.position", "target": {"kind": "legend", "id": "legend", "field": "position"}})
    return {"parameters": parameters, "bindings": bindings}
