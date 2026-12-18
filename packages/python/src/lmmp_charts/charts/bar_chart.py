"""Public facade for the reusable bar-chart primitive."""

from typing import Any

import plotly.graph_objects as go

from lmmp_charts.models.bar import BarChartConfig
from lmmp_charts.parametric.plotly.bar import bar_parameters
from lmmp_charts.rendering.plotly.bar_builder import BarBuilder


class BarChart:
    def __init__(self, model: BarChartConfig) -> None:
        if not isinstance(model, BarChartConfig):
            raise TypeError("BarChart requires a BarChartConfig instance.")
        self._model = model
        self._builder = BarBuilder()

    @property
    def model(self) -> BarChartConfig:
        return self._model

    def to_figure(self) -> go.Figure:
        return self._builder.build(self._model)

    def generate(self) -> dict[str, Any]:
        return self._builder.to_payload(self._model)

    def generate_parametric(self) -> dict[str, Any]:
        return {**self.generate(), "parametric": bar_parameters(self._model)}
