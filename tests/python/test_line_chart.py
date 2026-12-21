import json
import math
import unittest

from lmmp_charts import AxisSpec, LineChart, LineChartConfig, LineSeries


class LineChartTests(unittest.TestCase):
    def test_generate_preserves_point_order_and_configures_both_axes(self):
        model = LineChartConfig.from_dict({
            "series": [
                {"id": "pc", "name": "<Pc>", "points": [[3, 1], [1, 2]], "dash": "dot"},
                {"id": "data", "name": "Dados", "points": [[1, 5]], "color": "#A2482C"},
            ],
            "x_axis": {"title": "Saturação", "scale": "log", "direction": "descending"},
            "y_axis": {"title": "Pressão"},
        })
        chart = LineChart(model)
        payload = chart.generate()
        self.assertEqual(set(payload), {"data", "layout", "config"})
        self.assertEqual(json.loads(json.dumps(payload, allow_nan=False)), payload)
        first, second = payload["data"]
        self.assertEqual((first["uid"], first["mode"], first["name"]), ("pc", "lines", "&lt;Pc&gt;"))
        self.assertEqual((first["x"], first["y"], first["line"]["dash"]), ([3, 1], [1, 2], "dot"))
        self.assertEqual(second["line"]["color"], "#A2482C")
        x_axis = payload["layout"]["xaxis"]
        self.assertEqual((x_axis["title"]["text"], x_axis["type"], x_axis["autorange"]),
                         ("Saturação", "log", False))
        self.assertEqual(x_axis["range"], [math.log10(x_axis["tickvals"][-1]), math.log10(x_axis["tickvals"][0])])
        self.assertEqual(payload["layout"]["yaxis"]["title"]["text"], "Pressão")

    def test_reference_style_and_latex_labels_preserve_default_linear_scales(self):
        name = r"$f'\;\text{(referência)}$"
        title = r"$\begin{matrix}x & y\end{matrix}$"
        chart = LineChart(LineChartConfig((LineSeries("series", name, ((1, 1),)),), AxisSpec(title=title)))
        payload = chart.generate_parametric()
        axis = payload["layout"]["xaxis"]
        self.assertEqual(payload["layout"]["paper_bgcolor"], "#FFFFFF")
        self.assertEqual(payload["layout"]["plot_bgcolor"], "#FFFFFF")
        self.assertEqual(payload["layout"]["legend"]["bgcolor"], "rgba(255,255,255,0.9)")
        self.assertEqual((axis["type"], axis["mirror"], axis["ticks"]), ("linear", "allticks", "inside"))
        self.assertEqual(axis["minor"]["griddash"], "dot")
        self.assertEqual(axis["title"]["text"], title)
        self.assertEqual(payload["data"][0]["name"], name)
        self.assertEqual(payload["data"][0]["line"]["dash"], "solid")
        self.assertEqual(payload["parametric"]["parameters"]["axes.x.title"]["value"], title)

    def test_parametric_payload_adds_bindings_and_uses_stable_ids(self):
        chart = LineChart(LineChartConfig([LineSeries("pc", "Pressão", [[1, 3], [2, 5]])]))
        payload = chart.generate_parametric()
        contract = payload.pop("parametric")
        self.assertEqual(payload, chart.generate())
        self.assertEqual(contract["format"], "lmmp-parametric-plotly")
        self.assertEqual(contract["version"], "1.0.0")
        self.assertEqual(contract["parameters"]["series.pc.points"]["value"], [[1, 3], [2, 5]])
        self.assertIn({"parameter": "series.pc.points", "target": {
            "kind": "series", "id": "pc", "field": "points",
        }}, contract["bindings"])
        self.assertEqual(len(contract["bindings"]), 17)
        self.assertEqual(contract["parameters"]["legend.position"]["value"], "auto")

    def test_legend_avoids_line_segments_and_respects_axis_direction_and_fixed_corner(self):
        series = (LineSeries("sample", "Dados", ((1, 1), (1, 10), (10, 10))),)

        def anchors(**options):
            legend = LineChart(LineChartConfig(series, **options)).generate()["layout"]["legend"]
            return legend["xanchor"], legend["yanchor"]

        self.assertEqual(anchors(), ("right", "bottom"))
        self.assertEqual(anchors(y_axis=AxisSpec(scale="log", direction="descending")), ("right", "top"))
        self.assertEqual(anchors(legend_position="top-left"), ("left", "top"))
        with self.assertRaisesRegex(ValueError, "Legend position"):
            LineChartConfig(series, legend_position="middle")

    def test_rejects_invalid_coordinates_and_duplicate_ids(self):
        for point in ([True, 0], [float("inf"), 0], [10**500, 0], [0, 1, 2]):
            with self.subTest(point=point), self.assertRaises(ValueError):
                LineSeries("series", "Dados", [point])
        first = LineSeries("series", "Dados", [(1, 0)])
        with self.assertRaisesRegex(ValueError, "unique"):
            LineChartConfig([first, first])
        with self.assertRaisesRegex(ValueError, "axis Y.*positive"):
            LineChartConfig([first], y_axis=AxisSpec(scale="log"))

    def test_grid_style_and_end_ticks_are_set_independently_per_axis(self):
        chart = LineChart(LineChartConfig(
            (LineSeries("series", "Dados", ((0.15, 70), (0.92, 2))),),
            x_axis=AxisSpec(show_grid=False),
            y_axis=AxisSpec(scale="log", direction="descending", grid_color="#336699", grid_opacity=0.5),
        ))
        payload = chart.generate_parametric()
        x_axis, y_axis = (payload["layout"][key] for key in ("xaxis", "yaxis"))
        self.assertFalse(x_axis["showgrid"])
        self.assertFalse(x_axis["minor"]["showgrid"])
        self.assertTrue(y_axis["showgrid"])
        self.assertEqual(y_axis["gridcolor"], "rgba(51,102,153,0.5)")
        self.assertEqual(y_axis["minor"]["gridcolor"], "rgba(51,102,153,0.3)")
        self.assertEqual(x_axis["range"], [x_axis["tickvals"][0], x_axis["tickvals"][-1]])
        self.assertEqual(y_axis["range"], [math.log10(y_axis["tickvals"][-1]), math.log10(y_axis["tickvals"][0])])
        parameters = payload["parametric"]["parameters"]
        self.assertEqual(parameters["axes.x.show_grid"], {"type": "boolean", "value": False})
        self.assertEqual(parameters["axes.y.grid_opacity"], {"type": "number", "value": 0.5})
        for values in ({"show_grid": 1}, {"grid_color": "red"}, {"grid_opacity": 1.2}):
            with self.subTest(values=values), self.assertRaises(ValueError):
                AxisSpec(**values)

    def test_configuration_copies_input_sequences(self):
        points = [[1, 2]]
        series = [LineSeries("series", "Dados", points)]
        chart = LineChart(LineChartConfig(series))
        points[0][0] = 8
        series.clear()
        self.assertEqual(chart.generate()["data"][0]["x"], [1])


if __name__ == "__main__":
    unittest.main()
