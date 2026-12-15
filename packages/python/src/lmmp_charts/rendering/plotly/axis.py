"""Calculate Plotly axis ranges whose endpoints are both labelled ticks."""

from __future__ import annotations

import math
from typing import Any

from lmmp_charts.models.line import AxisSpec


def _tick_coordinates(low: float, high: float, logarithmic: bool) -> list[float]:
    if low == high:
        padding = 0.5 if logarithmic or low == 0 else max(abs(low) * 0.05, math.ulp(0.0))
        low = low - padding if math.isfinite(low - padding) else low
        high = high + padding if math.isfinite(high + padding) else high

    nominal = high / 5 - low / 5
    if not nominal > 0 or not math.isfinite(nominal):
        return [low, high]
    power = 10.0 ** math.floor(math.log10(nominal))
    if power == 0:
        return [low, high]
    step = next(factor * power for factor in (1, 2, 2.5, 5, 10) if factor == 10 or factor * power >= nominal)
    if logarithmic and high - low >= 1:
        step = max(1.0, step)
    if not (math.isfinite(step) and math.isfinite(low / step) and math.isfinite(high / step)):
        return [low, high]

    first, last = math.floor(low / step), math.ceil(high / step)
    if first >= last:
        return [low, high]
    ticks = [float(f"{index * step:.15g}") for index in range(first, last + 1)]
    ticks[0] = min(low, ticks[0]) if math.isfinite(ticks[0]) else low
    ticks[-1] = max(high, ticks[-1]) if math.isfinite(ticks[-1]) else high
    return ticks


def axis_ticks(axis: AxisSpec, low: float, high: float) -> dict[str, Any]:
    if axis.bounds is not None:
        low, high = axis.bounds
    logarithmic = axis.scale == "log"
    if logarithmic:
        start, end = math.log10(low), math.log10(high)
        span = end - start
        if 0 < span < 0.25:
            ticks = [tick for tick in _tick_coordinates(low, high, False) if tick > 0]
        else:
            coordinates = _tick_coordinates(start, end, True)
            if 0.25 <= span < 1:
                candidates = [decade + math.log10(factor)
                              for decade in range(math.floor(start), math.ceil(end) + 1)
                              for factor in (1, 2, 5)]
                first = max(tick for tick in candidates if tick <= start)
                last = min(tick for tick in candidates if tick >= end)
                coordinates = [tick for tick in candidates if first <= tick <= last]
            ticks = []
            for coordinate in coordinates:
                try:
                    value = float(f"{10.0 ** coordinate:.15g}")
                except OverflowError:
                    continue
                if math.isfinite(value) and value > 0:
                    ticks.append(value)
        if not ticks or ticks[0] > low:
            ticks.insert(0, low)
        if ticks[-1] < high:
            ticks.append(high)
    else:
        ticks = _tick_coordinates(low, high, False)
    if axis.bounds is not None:
        ticks = [low, *(tick for tick in ticks if low < tick < high), high]
    ticks = sorted(set(ticks))
    limits = [math.log10(ticks[0]), math.log10(ticks[-1])] if logarithmic else [ticks[0], ticks[-1]]
    if axis.direction == "descending":
        limits.reverse()
    return {"autorange": False, "range": limits, "tickmode": "array", "tickvals": ticks}


def grid_color(color: str, opacity: float) -> str:
    red, green, blue = (int(color[i:i + 2], 16) for i in (1, 3, 5))
    alpha = f"{float(opacity):.6f}".rstrip("0").rstrip(".") or "0"
    return f"rgba({red},{green},{blue},{alpha})"
