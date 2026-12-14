"""Choose a legend corner using the displayed coordinates of line segments."""

from itertools import pairwise
from math import hypot, log10

from lmmp_charts.models.line import LEGEND_POSITIONS, AxisSpec, LineChartConfig

_CORNERS = LEGEND_POSITIONS[1:]
Point = tuple[float, float]


def _display_coordinates(groups: list[list[float]], axis: AxisSpec) -> list[list[float]]:
    if axis.scale == "log":
        groups = [[log10(value) for value in coordinates] for coordinates in groups]
    low = min(map(min, groups))
    high = max(map(max, groups))
    scale = max(abs(low), abs(high), 1.0)
    low /= scale
    span = high / scale - low
    if not span:
        return [[0.5] * len(coordinates) for coordinates in groups]
    normalized = [[0.05 + 0.90 * ((value / scale - low) / span) for value in coordinates]
                  for coordinates in groups]
    if axis.direction == "descending":
        return [[1 - value for value in coordinates] for coordinates in normalized]
    return normalized


def _length_in_box(start: Point, end: Point, lower: Point, upper: Point) -> float:
    """Clip to the estimated legend rectangle and measure the portion inside it."""
    enter, leave = 0.0, 1.0
    for first, last, minimum, maximum in zip(start, end, lower, upper, strict=True):
        delta = last - first
        if delta == 0:
            if not minimum <= first <= maximum:
                return 0.0
            continue
        before, after = sorted(((minimum - first) / delta, (maximum - first) / delta))
        enter, leave = max(enter, before), min(leave, after)
        if enter >= leave:
            return 0.0
    return (leave - enter) * hypot(end[0] - start[0], end[1] - start[1])


def legend_layout(model: LineChartConfig) -> dict[str, float | str]:
    position = model.legend_position
    if position == "auto":
        width = min(0.54, max(0.22, 0.10 + 0.008 * max(len(series.name) for series in model.series)))
        height = min(0.94, max(0.12, 0.04 + 0.055 * len(model.series)))
        x_groups = _display_coordinates([[x for x, _ in series.points] for series in model.series], model.x_axis)
        y_groups = _display_coordinates([[y for _, y in series.points] for series in model.series], model.y_axis)
        curves = [list(zip(x, y, strict=True)) for x, y in zip(x_groups, y_groups, strict=True)]

        def overlap(corner: str) -> float:
            x = 0.02 if corner.endswith("left") else 0.98 - width
            y = 0.02 if corner.startswith("bottom") else 0.98 - height
            return sum(_length_in_box(start, end, (x, y), (x + width, y + height))
                       for points in curves for start, end in pairwise(points))

        position = min(_CORNERS, key=overlap)

    vertical, horizontal = position.split("-")
    return {
        "x": 0.02 if horizontal == "left" else 0.98,
        "y": 0.02 if vertical == "bottom" else 0.98,
        "xanchor": horizontal, "yanchor": vertical,
        "bgcolor": "rgba(255,255,255,0.9)",
    }
