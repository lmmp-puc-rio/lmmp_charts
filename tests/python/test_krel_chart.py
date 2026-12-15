import unittest

from lmmp_charts import KRelChart, LineSeries


class KRelChartTests(unittest.TestCase):
    def test_fixed_domains_labels_and_shared_layout_for_multiple_curves(self):
        water = LineSeries("water", "Água", ((20, 0), (85, 0.6)))
        oil = LineSeries("oil", "Óleo", ((20, 0.8), (85, 0)), dash="dash")
        chart = KRelChart((water, oil), phase="água")
        payload = chart.generate()
        axes = payload["layout"]

        self.assertEqual([trace["uid"] for trace in payload["data"]], ["water", "oil"])
        self.assertEqual(axes["xaxis"]["title"]["text"], r"$\phi_{\text{água}}\,[\%]$")
        self.assertEqual(axes["yaxis"]["title"]["text"], r"$K_r\,[-]$")
        for name, bounds in (("xaxis", [0, 100]), ("yaxis", [0, 1])):
            self.assertEqual(axes[name]["range"], bounds)
            self.assertEqual([axes[name]["tickvals"][0], axes[name]["tickvals"][-1]], bounds)
            self.assertEqual(axes[name]["gridcolor"], "rgba(232,232,232,1)")

    def test_phase_binding_and_point_bounds_are_present_in_the_payload(self):
        chart = KRelChart((LineSeries("water", "Água", ((0, 0), (100, 1))),), phase="água")
        payload = chart.generate_parametric()
        document = payload.pop("parametric")

        self.assertEqual(payload, chart.generate())
        self.assertEqual(set(document["parameters"]), {"phase", "series.water.points", "series.water.name", "series.water.color", "series.water.dash"})
        self.assertEqual(document["parameters"]["series.water.name"]["value"], "Água")
        self.assertEqual(document["parameters"]["series.water.points"]["bounds"], {"x": [0, 100], "y": [0, 1]})
        phase = next(binding for binding in document["bindings"] if binding["parameter"] == "phase")
        self.assertEqual(phase["target"], {"kind": "axis", "id": "x", "field": "title"})
        self.assertIn({"var": "phase"}, phase["expression"]["args"])

    def test_out_of_domain_points_are_rejected(self):
        for point, axis in (((-1, 0), "X"), ((101, 0), "X"), ((1, -0.01), "Y"), ((1, 1.01), "Y")):
            with self.subTest(point=point), self.assertRaisesRegex(ValueError, f"Axis {axis} coordinates"):
                KRelChart((LineSeries("water", "Água", (point,)),), phase="água")


if __name__ == "__main__":
    unittest.main()
