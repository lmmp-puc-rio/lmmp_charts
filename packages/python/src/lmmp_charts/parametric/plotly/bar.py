"""Editable bar values, labels, colors and layout, using native Plotly targets."""

from typing import Any

from lmmp_charts.models.bar import BAR_MODES, BarChartConfig

from .axes import axis_parameters


def bar_parameters(model: BarChartConfig) -> dict[str, Any]:
    document = axis_parameters(model.x_axis, model.y_axis, model.legend_position)
    parameters, bindings = document["parameters"], document["bindings"]
    parameters.pop("axes.x.scale", None)
    bindings[:] = [binding for binding in bindings if binding["parameter"] != "axes.x.scale"]
    if model.orientation == "h":
        for binding in bindings:
            if binding["target"]["kind"] == "axis":
                binding["target"]["id"] = "y" if binding["target"]["id"] == "x" else "x"
    for series in model.series:
        fields = {
            "values": {"type": "numbers", "value": list(series.values)},
            "labels": {"type": "labels", "value": list(series.positions)},
            "name": {"type": "string", "value": series.name},
            "color": {"type": "colors", "value": series.color if isinstance(series.color, str) else list(series.color)},
        }
        if model.y_axis.bounds is not None:
            fields["values"].update(min=model.y_axis.bounds[0], max=model.y_axis.bounds[1])
        if model.x_axis.bounds is not None:
            fields["labels"].update(min=model.x_axis.bounds[0], max=model.x_axis.bounds[1])
        for field, definition in fields.items():
            parameter = f"series.{series.id}.{field}"
            parameters[parameter] = definition
            bindings.append({"parameter": parameter, "target": {"kind": "series", "id": series.id, "field": field}})
    for field, definition in {
        "mode": {"type": "enum", "value": model.mode, "options": list(BAR_MODES)},
        "gap": {"type": "number", "value": float(model.gap)},
        "group_gap": {"type": "number", "value": float(model.group_gap)},
        "orientation": {"type": "enum", "value": model.orientation, "options": ["v", "h"]},
    }.items():
        parameter = f"bars.{field}"
        parameters[parameter] = definition
        bindings.append({"parameter": parameter, "target": {"kind": "bars", "id": "bars", "field": field}})
    return {"format": "lmmp-parametric-plotly", "version": "1.0.0", **document,
            "dataAxes": [identifier for identifier, axis in (
                (("x", model.x_axis), ("y", model.y_axis)) if model.orientation == "v" else
                (("y", model.x_axis), ("x", model.y_axis))) if axis.bounds is None]}
