"""Relative permeability curves plotted against saturation in percent."""

from typing import Any

import plotly.graph_objects as go

from lmmp_charts.models.line import AxisSpec, LineChartConfig, LineSeries

from .line_chart import LineChart
from .saturation_line import SATURATION_GRID_COLOR, saturation_axis, series_parameters


class KRelChart:
    """Draw one or more phase curves within the physical saturation and Kr domains."""

    def __init__(self, series: tuple[LineSeries, ...], *, phase: str) -> None:
        self._line = LineChart(LineChartConfig(
            series=series,
            x_axis=saturation_axis(phase),
            y_axis=AxisSpec(title=r"$K_r\,[-]$", bounds=(0, 1), grid_color=SATURATION_GRID_COLOR),
        ))
        self._phase = phase

    def to_figure(self) -> go.Figure:
        return self._line.to_figure()

    def generate(self) -> dict[str, Any]:
        return self._line.generate()

    def generate_parametric(self) -> dict[str, Any]:
        return series_parameters(self._line.generate_parametric(), phase=self._phase)
