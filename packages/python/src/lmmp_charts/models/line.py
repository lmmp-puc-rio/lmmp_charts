"""Backend-independent configuration for line charts."""

from __future__ import annotations

import math
import re
from collections.abc import Mapping
from dataclasses import dataclass, field
from numbers import Real
from typing import Any, Literal

from .base import ConfigModel

LINE_DASHES = ("solid", "dot", "dash", "longdash", "dashdot", "longdashdot")
AXIS_SCALES = ("linear", "log")
AXIS_DIRECTIONS = ("ascending", "descending")
LEGEND_POSITIONS = ("auto", "top-right", "top-left", "bottom-right", "bottom-left")
MAX_SERIES = 32
MAX_POINTS = 10_000
MAX_TEXT_LENGTH = 200
_ID = re.compile(r"[A-Za-z][A-Za-z0-9_-]{0,47}")
_COLOR = re.compile(r"#[0-9A-Fa-f]{6}")


@dataclass(frozen=True, slots=True)
class AxisSpec(ConfigModel):
    """The title, scale and display direction of a numeric axis."""

    title: str = ""
    scale: Literal["linear", "log"] = "linear"
    direction: Literal["ascending", "descending"] = "ascending"
    show_grid: bool = True
    grid_color: str = "#DADADA"
    grid_opacity: float = 1.0
    bounds: tuple[float, float] | None = None

    def __post_init__(self) -> None:
        self.validate()
        if self.bounds is not None:
            object.__setattr__(self, "bounds", tuple(float(value) for value in self.bounds))

    def validate(self) -> None:
        if not isinstance(self.title, str) or len(self.title) > MAX_TEXT_LENGTH:
            raise ValueError(f"Axis title must be a string of up to {MAX_TEXT_LENGTH} characters.")
        if self.scale not in AXIS_SCALES:
            raise ValueError("Axis scale must be linear or log.")
        if self.direction not in AXIS_DIRECTIONS:
            raise ValueError("Axis direction must be ascending or descending.")
        if not isinstance(self.show_grid, bool):
            raise ValueError("Axis show_grid must be a boolean.")
        if not isinstance(self.grid_color, str) or not _COLOR.fullmatch(self.grid_color):
            raise ValueError("Axis grid color must use #RRGGBB.")
        if (not isinstance(self.grid_opacity, Real) or isinstance(self.grid_opacity, bool)
                or not 0 <= self.grid_opacity <= 1):
            raise ValueError("Axis grid opacity must be a number between 0 and 1.")
        if self.bounds is not None:
            if (not isinstance(self.bounds, (list, tuple)) or len(self.bounds) != 2
                    or not all(isinstance(value, Real) and not isinstance(value, bool)
                               and -math.inf < value < math.inf for value in self.bounds)
                    or self.bounds[0] >= self.bounds[1]):
                raise ValueError("Axis bounds must be an increasing pair of finite numbers.")
            if self.scale == "log" and self.bounds[0] <= 0:
                raise ValueError("Logarithmic axis bounds must be positive.")


@dataclass(frozen=True, slots=True)
class LineSeries(ConfigModel):
    """One named series with a stable ID and ordered (x, y) pairs."""

    id: str
    name: str
    points: tuple[tuple[float, float], ...]
    color: str = "#2056A4"
    dash: Literal["solid", "dot", "dash", "longdash", "dashdot", "longdashdot"] = "solid"

    def __post_init__(self) -> None:
        self.validate()
        object.__setattr__(self, "points", tuple((float(x), float(y)) for x, y in self.points))

    def validate(self) -> None:
        if not isinstance(self.id, str) or not _ID.fullmatch(self.id):
            raise ValueError("Series ID must start with a letter and contain up to 48 letters, digits, underscores or hyphens.")
        if not isinstance(self.name, str) or not self.name.strip() or len(self.name) > MAX_TEXT_LENGTH:
            raise ValueError(f"Series name must contain 1 to {MAX_TEXT_LENGTH} characters.")
        if not isinstance(self.color, str) or not _COLOR.fullmatch(self.color):
            raise ValueError("Series color must use #RRGGBB.")
        if self.dash not in LINE_DASHES:
            raise ValueError("Unsupported line dash style.")
        if not isinstance(self.points, (list, tuple)) or not 1 <= len(self.points) <= MAX_POINTS:
            raise ValueError(f"Each series requires 1 to {MAX_POINTS} points.")
        for point in self.points:
            if not isinstance(point, (list, tuple)) or len(point) != 2:
                raise ValueError("Each point must be an (x, y) pair.")
            try:
                finite = all(isinstance(value, Real) and not isinstance(value, bool)
                             and math.isfinite(value) for value in point)
            except OverflowError:
                finite = False
            if not finite:
                raise ValueError("Point coordinates must be finite numbers.")


@dataclass(frozen=True, slots=True)
class LineChartConfig(ConfigModel):
    """Series and axes shared by the generic chart and its domain presets."""

    series: tuple[LineSeries, ...]
    x_axis: AxisSpec = field(default_factory=AxisSpec)
    y_axis: AxisSpec = field(default_factory=AxisSpec)
    legend_position: Literal["auto", "top-right", "top-left", "bottom-right", "bottom-left"] = "auto"

    @classmethod
    def _normalize_dict(cls, data: dict[str, Any]) -> dict[str, Any]:
        if isinstance(data.get("series"), (list, tuple)):
            data["series"] = tuple(
                LineSeries.from_dict(series) if isinstance(series, Mapping) else series
                for series in data["series"]
            )
        for name in ("x_axis", "y_axis"):
            if isinstance(data.get(name), Mapping):
                data[name] = AxisSpec.from_dict(data[name])
        return data

    def __post_init__(self) -> None:
        self.validate()
        object.__setattr__(self, "series", tuple(self.series))

    def validate(self) -> None:
        if self.legend_position not in LEGEND_POSITIONS:
            raise ValueError("Legend position must be auto or a corner of the plot.")
        if not isinstance(self.series, (list, tuple)) or not 1 <= len(self.series) <= MAX_SERIES:
            raise ValueError(f"A line chart requires 1 to {MAX_SERIES} series.")
        if any(not isinstance(series, LineSeries) for series in self.series):
            raise TypeError("Each series must be a LineSeries.")
        if len({series.id for series in self.series}) != len(self.series):
            raise ValueError("Series IDs must be unique.")
        for index, (name, axis) in enumerate((("X", self.x_axis), ("Y", self.y_axis))):
            if not isinstance(axis, AxisSpec):
                raise TypeError(f"Axis {name} must be an AxisSpec.")
            if axis.bounds is not None:
                low, high = axis.bounds
                if any(not low <= point[index] <= high for series in self.series for point in series.points):
                    raise ValueError(f"Axis {name} coordinates must be between {low:g} and {high:g}.")
            if axis.scale == "log" and any(
                point[index] <= 0 for series in self.series for point in series.points
            ):
                raise ValueError(f"Logarithmic axis {name} requires positive coordinates.")
