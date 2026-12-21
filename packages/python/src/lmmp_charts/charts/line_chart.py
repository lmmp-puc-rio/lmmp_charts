"""Public chart facade for one or more editable line series."""

from typing import Any

import plotly.graph_objects as go

from lmmp_charts.models.line import LineChartConfig
from lmmp_charts.parametric.plotly import line_parameters
from lmmp_charts.rendering.plotly.line_builder import LineBuilder


class LineChart:
    """Generate static or locally editable Plotly figures from a line chart configuration."""

    def __init__(self, model: LineChartConfig) -> None:
        if not isinstance(model, LineChartConfig):
            raise TypeError("LineChart requires a LineChartConfig instance.")
        self._model = model
        self._builder = LineBuilder()

    @property
    def model(self) -> LineChartConfig:
        return self._model

    def to_figure(self) -> go.Figure:
        return self._builder.build(self._model)

    def generate(self) -> dict[str, Any]:
        return self._builder.to_payload(self._model)

    def generate_parametric(self) -> dict[str, Any]:
        return {**self.generate(), "parametric": line_parameters(self._model)}
