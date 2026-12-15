import unittest

from lmmp_charts import PcChart


class PcChartTests(unittest.TestCase):
    def test_figure_and_fixed_labels_follow_the_constructor(self):
        chart = PcChart(((0, 130), (100, -4)), phase="água", pressure_unit="kPa", name="Drenagem", color="#123456", dash="dot")
        data, layout = chart.generate()["data"], chart.generate()["layout"]

        self.assertEqual(len(data), 1)
        self.assertEqual((data[0]["x"], data[0]["y"]), ([0, 100], [130, -4]))
        self.assertEqual(data[0]["line"], {"color": "#123456", "dash": "dot"})
        self.assertEqual(data[0]["name"], "Drenagem")
        self.assertEqual(layout["xaxis"]["title"]["text"], r"$\phi_{\text{água}}\,[\%]$")
        self.assertEqual(layout["yaxis"]["title"]["text"], r"$P_c\,[\text{kPa}]$")
        self.assertEqual(layout["xaxis"]["range"], [0, 100])
        self.assertEqual(layout["xaxis"]["gridcolor"], "rgba(232,232,232,1)")
        self.assertEqual(chart.to_figure().data[0].uid, "pc")

    def test_payload_exposes_series_and_saturation_phase(self):
        chart = PcChart(((12, 50), (80, 10)), phase="w", pressure_unit="bar")
        payload = chart.generate_parametric()
        document = payload.pop("parametric")

        self.assertEqual(payload, chart.generate())
        self.assertEqual(set(document["parameters"]), {"phase", "series.pc.points", "series.pc.name", "series.pc.color", "series.pc.dash"})
        self.assertEqual(document["parameters"]["phase"], {"type": "string", "value": "w", "format": "label-token"})
        phase = next(binding for binding in document["bindings"] if binding["parameter"] == "phase")
        self.assertEqual(phase["target"], {"kind": "axis", "id": "x", "field": "title"})
        self.assertEqual(phase["expression"], {"op": "concat", "args": [
            {"const": r"$\phi_{\text{"}, {"var": "phase"}, {"const": r"}}\,[\%]$"},
        ]})
        self.assertEqual(document["parameters"]["series.pc.name"]["value"], r"$P_c$")
        self.assertEqual(document["parameters"]["series.pc.points"]["bounds"], {"x": [0, 100]})
        self.assertEqual(document["dataAxes"], ["y"])

    def test_invalid_saturation_phase_and_unit_are_rejected(self):
        with self.assertRaisesRegex(ValueError, "Axis X coordinates"):
            PcChart(((101, 130),), phase="w", pressure_unit="kPa")
        with self.assertRaisesRegex(ValueError, "Phase"):
            PcChart(((0, 130),), phase=r"\frac{1}{2}", pressure_unit="kPa")
        with self.assertRaisesRegex(ValueError, "Pressure unit"):
            PcChart(((0, 130),), phase="w", pressure_unit="")


if __name__ == "__main__":
    unittest.main()
