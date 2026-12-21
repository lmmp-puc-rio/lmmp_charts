"""Backend-independent series and configuration for oriented bar charts."""

from collections.abc import Mapping
from dataclasses import dataclass, field
import math
from numbers import Real
import re
from typing import Any

from .base import ConfigModel
from .line import AxisSpec, LEGEND_POSITIONS, LineSeries, MAX_POINTS, MAX_SERIES

BAR_MODES = ("group", "stack", "relative")
_COLOR = re.compile(r"#[0-9A-Fa-f]{6}")


@dataclass(frozen=True, slots=True)
class BarSeries(ConfigModel):
    """Values and optional numeric positions or category labels for one series.

    A scalar color paints the whole series. A color tuple paints individual
    bars and must have exactly as many entries as ``values``.
    """

    id: str
    name: str
    values: tuple[float, ...]
    labels: tuple[str | float, ...] | None = None
    color: str | tuple[str, ...] = "#1F77B4"
    widths: tuple[float, ...] | None = None

    def __post_init__(self) -> None:
        self.validate()
        object.__setattr__(self, "values", tuple(float(value) for value in self.values))
        if self.labels is not None:
            object.__setattr__(self, "labels", tuple(self.labels) if isinstance(self.labels[0], str) else tuple(float(value) for value in self.labels))
        if not isinstance(self.color, str):
            object.__setattr__(self, "color", tuple(self.color))
        if self.widths is not None:
            object.__setattr__(self, "widths", tuple(float(value) for value in self.widths))

    @property
    def positions(self) -> tuple[str | float, ...]:
        return self.labels if self.labels is not None else tuple(range(1, len(self.values) + 1))

    def validate(self) -> None:
        if not isinstance(self.values, (list, tuple)) or not 1 <= len(self.values) <= MAX_POINTS:
            raise ValueError(f"A bar series requires 1 to {MAX_POINTS} values.")
        # Reuse the existing ID, legend-name and finite-coordinate validation.
        LineSeries(self.id, self.name, tuple((index, value) for index, value in enumerate(self.values)))
        if self.labels is not None:
            if not isinstance(self.labels, (list, tuple)) or len(self.labels) != len(self.values):
                raise ValueError("Bar labels must match the number of values.")
            categorical = all(isinstance(value, str) and value.strip() and len(value) <= 200 for value in self.labels)
            try:
                numeric = all(isinstance(value, Real) and not isinstance(value, bool)
                              and math.isfinite(value) for value in self.labels)
            except OverflowError:
                numeric = False
            if not (categorical or numeric) or len(set(self.labels)) != len(self.labels):
                raise ValueError("Bar labels must be unique category strings or finite numeric positions.")
        colors = (self.color,) if isinstance(self.color, str) else self.color
        if (not isinstance(colors, (tuple, list)) or not colors
                or any(not isinstance(color, str) or not _COLOR.fullmatch(color) for color in colors)
                or (not isinstance(self.color, str) and len(colors) != len(self.values))):
            raise ValueError("Bar color must be #RRGGBB or one #RRGGBB color per value.")
        if self.widths is not None:
            try:
                valid_widths = (isinstance(self.widths, (tuple, list)) and len(self.widths) == len(self.values)
                    and all(isinstance(width, Real) and not isinstance(width, bool)
                            and math.isfinite(width) and width > 0 for width in self.widths))
            except OverflowError:
                valid_widths = False
            if not valid_widths or any(isinstance(label, str) for label in self.positions):
                raise ValueError("Bar widths require a positive finite width per numeric position.")


@dataclass(frozen=True, slots=True)
class BarChartConfig(ConfigModel):
    """Bar axes are logical: X describes categories, Y describes values."""

    series: tuple[BarSeries, ...]
    x_axis: AxisSpec = field(default_factory=AxisSpec)
    y_axis: AxisSpec = field(default_factory=AxisSpec)
    mode: str = "group"
    gap: float = 0.0
    group_gap: float = 0.0
    legend_position: str = "auto"
    orientation: str = "v"

    @classmethod
    def _normalize_dict(cls, data: dict[str, Any]) -> dict[str, Any]:
        if isinstance(data.get("series"), (list, tuple)):
            data["series"] = tuple(BarSeries.from_dict(item) if isinstance(item, Mapping) else item for item in data["series"])
        for name in ("x_axis", "y_axis"):
            if isinstance(data.get(name), Mapping):
                data[name] = AxisSpec.from_dict(data[name])
        return data

    def __post_init__(self) -> None:
        self.validate()
        object.__setattr__(self, "series", tuple(self.series))

    @property
    def categorical(self) -> bool:
        return isinstance(self.series[0].positions[0], str)

    def validate(self) -> None:
        if (not isinstance(self.series, (tuple, list)) or not 1 <= len(self.series) <= MAX_SERIES
                or any(not isinstance(series, BarSeries) for series in self.series)):
            raise ValueError(f"A bar chart requires 1 to {MAX_SERIES} BarSeries instances.")
        if len({series.id for series in self.series}) != len(self.series):
            raise ValueError("Series IDs must be unique.")
        if self.mode not in BAR_MODES:
            raise ValueError("Bar mode must be group, stack or relative.")
        if self.orientation not in ("v", "h"):
            raise ValueError("Bar orientation must be v or h.")
        if self.legend_position not in LEGEND_POSITIONS:
            raise ValueError("Unsupported legend position.")
        for value in (self.gap, self.group_gap):
            if not isinstance(value, Real) or isinstance(value, bool) or not 0 <= value <= 1:
                raise ValueError("Bar spacing must be a number between 0 and 1.")
        for axis in (self.x_axis, self.y_axis):
            if not isinstance(axis, AxisSpec):
                raise TypeError("Bar axes must be AxisSpec instances.")
        if self.x_axis.scale != "linear":
            raise ValueError("The bar category/position axis must always be linear.")
        for series in self.series:
            if any(isinstance(label, str) != self.categorical for label in series.positions):
                raise ValueError("All series must use the same category or numeric X coordinate type.")
            for dimension, (axis, values) in enumerate(((self.x_axis, series.positions), (self.y_axis, series.values))):
                if dimension == 0 and self.categorical:
                    if axis.scale != "linear" or axis.bounds is not None:
                        raise ValueError("Categorical axes do not support logarithmic scales or numeric bounds.")
                    continue
                if axis.scale == "log" and any(value <= 0 for value in values):
                    raise ValueError("Logarithmic axes require positive bar coordinates.")
                if axis.bounds is not None and any(not axis.bounds[0] <= value <= axis.bounds[1] for value in values):
                    raise ValueError("Bar coordinates must be within the axis bounds.")
        if self.mode != "group":
            positive, negative = {}, {}
            for series in self.series:
                for label, value in zip(series.positions, series.values):
                    totals = positive if value >= 0 else negative
                    totals[label] = totals.get(label, 0.0) + value
            totals = [*positive.values(), *negative.values()]
            if any(not math.isfinite(value) for value in totals):
                raise ValueError("Stacked bar totals must be finite.")
            if self.y_axis.bounds is not None and any(not self.y_axis.bounds[0] <= value <= self.y_axis.bounds[1] for value in totals):
                raise ValueError("Stacked bar totals must be within the axis bounds.")
