"""Shared saturation labels and editable series for pressure and permeability charts."""

import re
from typing import Any

from lmmp_charts.models.line import AxisSpec

_PHASE = re.compile(r"[^\W_]+(?:[ -][^\W_]+)*")
_SATURATION_PREFIX = r"$\phi_{\text{"
_SATURATION_SUFFIX = r"}}\,[\%]$"
SATURATION_GRID_COLOR = "#E8E8E8"


def saturation_axis(phase: str) -> AxisSpec:
    if not isinstance(phase, str) or len(phase) > 32 or not _PHASE.fullmatch(phase):
        raise ValueError("Phase must be a label of up to 32 letters, digits, spaces or hyphens.")
    return AxisSpec(title=f"{_SATURATION_PREFIX}{phase}{_SATURATION_SUFFIX}",
                    bounds=(0, 100), grid_color=SATURATION_GRID_COLOR)


def series_parameters(payload: dict[str, Any], phase: str | None = None) -> dict[str, Any]:
    """Expose series data, names and stroke style for the preset."""
    document = payload["parametric"]
    bindings = [binding for binding in document["bindings"]
                if binding["target"]["kind"] == "series" and binding["target"]["field"] in {"points", "name", "color", "dash"}]
    parameters = {binding["parameter"]: document["parameters"][binding["parameter"]] for binding in bindings}
    if phase is not None:
        parameters["phase"] = {"type": "string", "value": phase, "format": "label-token"}
        bindings.append({
            "parameter": "phase",
            "target": {"kind": "axis", "id": "x", "field": "title"},
            "expression": {"op": "concat", "args": [
                {"const": _SATURATION_PREFIX}, {"var": "phase"}, {"const": _SATURATION_SUFFIX},
            ]},
        })
    document.update(parameters=parameters, bindings=bindings)
    return payload
