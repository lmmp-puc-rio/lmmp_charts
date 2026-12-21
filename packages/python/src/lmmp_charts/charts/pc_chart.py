"""Capillary pressure plotted against a phase's saturation in percent."""

import re
from typing import Any

import plotly.graph_objects as go

from lmmp_charts.models.line import AxisSpec, LineChartConfig, LineSeries

from .line_chart import LineChart
from .saturation_line import SATURATION_GRID_COLOR, saturation_axis, series_parameters

_PRESSURE_UNIT = re.compile(r"[A-Za-z0-9µμ²³][A-Za-z0-9µμ²³/ .·-]{0,23}")


class PcChart:
    """Draw one pressure series with preset labels and an editable saturation phase."""

    def __init__(self, points: tuple[tuple[float, float], ...], *, phase: str,
                 pressure_unit: str, name: str = r"$P_c$", color: str = "#2056A4", dash: str = "solid") -> None:
        if not isinstance(pressure_unit, str) or not _PRESSURE_UNIT.fullmatch(pressure_unit):
            raise ValueError("Pressure unit must be a plain unit label, such as kPa, bar or psi.")
        self._line = LineChart(LineChartConfig(
            series=(LineSeries("pc", name, points, color=color, dash=dash),),
            x_axis=saturation_axis(phase),
            y_axis=AxisSpec(title=rf"$P_c\,[\text{{{pressure_unit}}}]$", grid_color=SATURATION_GRID_COLOR),
        ))
        self._phase = phase

    def to_figure(self) -> go.Figure:
        return self._line.to_figure()

    def generate(self) -> dict[str, Any]:
        return self._line.generate()

    def generate_parametric(self) -> dict[str, Any]:
        payload = series_parameters(self._line.generate_parametric(), phase=self._phase)
        payload["parametric"]["dataAxes"] = ["y"]
        return payload
