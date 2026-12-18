import json
from pathlib import Path
import unittest

from lmmp_charts import AxisSpec, BarChart, BarChartConfig, BarSeries

ROOT = Path(__file__).resolve().parents[2]


class BarChartTests(unittest.TestCase):
    def test_default_color_zero_gaps_and_common_outputs(self):
        model = BarChartConfig((BarSeries("bars", "Barras", (3, 5, 2)),))
        chart = BarChart(model)
        payload = chart.generate()
        self.assertIs(chart.model, model)
        self.assertEqual(set(payload), {"data", "layout", "config"})
        self.assertEqual(payload["data"][0]["marker"]["color"], "#1F77B4")
        self.assertEqual(payload["data"][0]["x"], [1, 2, 3])
        self.assertEqual((payload["layout"]["bargap"], payload["layout"]["bargroupgap"]), (0, 0))
        self.assertEqual(chart.to_figure().data[0].uid, "bars")
        interactive = chart.generate_parametric()
        self.assertIn("parameters", interactive.pop("parametric"))
        self.assertEqual(interactive, payload)

    def test_categorical_grouping_per_bar_colors_and_latex(self):
        model = BarChartConfig.from_dict({"series": [
            {"id": "a", "name": "$A$", "values": [2, 4], "labels": ["A", "<B>"], "color": ["#123456", "#ABCDEF"]},
            {"id": "b", "name": "B", "values": [3, 5], "labels": ["A", "<B>"], "color": "#A2482C"},
        ], "x_axis": {"title": "$x$", "direction": "descending"}, "gap": 0.2, "group_gap": 0.1})
        chart = BarChart(model)
        payload = chart.generate_parametric()
        self.assertEqual(payload["data"][0]["marker"]["color"], ["#123456", "#ABCDEF"])
        self.assertEqual(payload["data"][0]["name"], "$A$")
        self.assertEqual(payload["layout"]["xaxis"]["categoryarray"], ["A", "&lt;B&gt;"])
        self.assertEqual(payload["layout"]["xaxis"]["range"], [1.5, -0.5])
        self.assertEqual(payload["layout"]["barmode"], "group")
        self.assertNotIn("axes.x.scale", payload["parametric"]["parameters"])

    def test_stacks_include_total_height_and_negative_baselines(self):
        series = (BarSeries("a", "A", (8, -3)), BarSeries("b", "B", (7, -4)))
        for mode in ("stack", "relative"):
            figure = BarChart(BarChartConfig(series, mode=mode)).to_figure()
            self.assertGreaterEqual(figure.layout.yaxis.range[1], 15)
            self.assertLessEqual(figure.layout.yaxis.range[0], -7)
            self.assertEqual(figure.layout.barmode, mode)

    def test_fixed_bounds_and_immutable_inputs(self):
        values, labels, colors = [2, 4], [1, 2], ["#123456", "#ABCDEF"]
        series = BarSeries("a", "A", values, labels, colors)
        values[0], labels[0], colors[0] = 99, 99, "#000000"
        self.assertEqual((series.values[0], series.labels[0], series.color[0]), (2, 1, "#123456"))
        payload = BarChart(BarChartConfig((series,), y_axis=AxisSpec(bounds=(0, 10)))).generate_parametric()
        self.assertEqual(payload["layout"]["yaxis"]["range"], [0, 10])
        self.assertNotIn("y", payload["parametric"]["dataAxes"])
        self.assertEqual(payload["parametric"]["parameters"]["series.a.values"]["max"], 10)

    def test_rejects_mismatched_labels_colors_and_nonfinite_values(self):
        cases = [dict(values=[]), dict(values=[True]), dict(values=[float("nan")]),
                 dict(values=[2], labels=["A", "B"]), dict(values=[1, 2], labels=["A", "A"]),
                 dict(values=[2], color=["#123456", "#ABCDEF"]), dict(values=[2], color="red"),
                 dict(values=[2], labels=[10**400]), dict(values=[2], widths=[10**400])]
        for options in cases:
            with self.subTest(options=options), self.assertRaises(ValueError):
                BarSeries("a", "A", **options)
        for options in ({"gap": -0.1}, {"group_gap": 1.1}, {"gap": True}, {"mode": "overlap"}):
            with self.subTest(options=options), self.assertRaises(ValueError):
                BarChartConfig((BarSeries("a", "A", (1,)),), **options)

    def test_python_payload_matches_cross_language_fixture(self):
        model = BarChartConfig.from_json_file(ROOT / "examples/standalone/bar_chart_playground/example.json")
        expected = json.loads((ROOT / "tests/integration/fixtures/bar_chart.json").read_text(encoding="utf-8"))
        self.assertEqual(BarChart(model).generate_parametric(), expected)

    def test_horizontal_bars_move_labels_values_titles_and_stacked_limits(self):
        model = BarChartConfig((BarSeries("a", "A", (8, -3), ("One", "Two")),
                                BarSeries("b", "B", (7, -4), ("One", "Two"))),
                               x_axis=AxisSpec(title="Categorias"), y_axis=AxisSpec(title="Valores"),
                               orientation="h", mode="relative")
        payload = BarChart(model).generate_parametric()
        trace, layout = payload["data"][0], payload["layout"]
        self.assertEqual((trace["orientation"], trace["x"], trace["y"]), ("h", [8, -3], ["One", "Two"]))
        self.assertEqual(layout["xaxis"]["title"]["text"], "Valores")
        self.assertEqual(layout["yaxis"]["title"]["text"], "Categorias")
        self.assertEqual(layout["yaxis"]["type"], "category")
        self.assertGreaterEqual(layout["xaxis"]["range"][1], 15)
        self.assertLessEqual(layout["xaxis"]["range"][0], -7)
        self.assertNotIn("axes.x.scale", payload["parametric"]["parameters"])
        self.assertEqual(payload["parametric"]["parameters"]["bars.orientation"]["value"], "h")

    def test_numeric_category_axis_is_linear_and_values_may_be_logarithmic(self):
        series = (BarSeries("a", "A", (1, 10), (1, 2)),)
        with self.assertRaisesRegex(ValueError, "category/position axis"):
            BarChartConfig(series, x_axis=AxisSpec(scale="log"))
        chart = BarChart(BarChartConfig(series, y_axis=AxisSpec(scale="log"), orientation="h"))
        payload = chart.generate_parametric()
        self.assertEqual(payload["layout"]["xaxis"]["type"], "log")
        self.assertEqual(payload["layout"]["yaxis"]["type"], "linear")
        self.assertNotIn("axes.x.scale", payload["parametric"]["parameters"])
        with self.assertRaisesRegex(ValueError, "orientation"):
            BarChartConfig(series, orientation="invalid")


if __name__ == "__main__":
    unittest.main()
