import json
from pathlib import Path
import unittest

import numpy as np

from lmmp_charts import HistChart

ROOT = Path(__file__).resolve().parents[2]


class HistChartTests(unittest.TestCase):
    def test_python_calculates_bins_counts_mean_and_median(self):
        samples = np.array([0, 1, 1, 2, 10], dtype=float)
        original = samples.copy()
        chart = HistChart(samples, bins=2, x_range=(0, 10), y_range=(0, 5),
                          x_title="$d$", y_title="Contagem de gargantas")
        payload = chart.generate_parametric()
        trace, layout = payload["data"][0], payload["layout"]
        self.assertEqual((trace["x"], trace["y"], trace["width"]), ([2.5, 7.5], [4, 1], [5, 5]))
        self.assertEqual(layout["xaxis"]["range"], [0, 10])
        self.assertEqual(layout["yaxis"]["range"], [0, 5])
        self.assertEqual((layout["xaxis"]["type"], layout["yaxis"]["type"]), ("linear", "linear"))
        self.assertFalse(layout["xaxis"]["showgrid"])
        self.assertFalse(layout["yaxis"]["showgrid"])
        mean, median = layout["shapes"]
        self.assertEqual((mean["x0"], median["x0"]), (2.8, 1))
        self.assertTrue(mean["visible"])
        self.assertFalse(median["visible"])
        self.assertEqual(mean["line"], {"color": "#FF9900", "dash": "dot", "width": 3})
        self.assertEqual(layout["yaxis"]["title"]["text"], "Contagem de gargantas")
        np.testing.assert_array_equal(samples, original)

    def test_frontend_contract_exposes_only_appearance_and_statistic_choice(self):
        payload = HistChart([1, 2, 8], bins=3).generate_parametric()
        parameters = payload["parametric"]["parameters"]
        self.assertEqual(set(parameters), {
            "series.distribution.name", "series.distribution.color", "axes.x.title", "axes.y.title",
            "histogram.statistic", "histogram.line_color", "histogram.line_dash",
            "histogram.mean_name", "histogram.median_name",
        })
        self.assertEqual(parameters["histogram.statistic"]["options"], ["mean", "median"])
        self.assertNotIn("dataAxes", payload["parametric"])
        self.assertNotIn("document", payload["parametric"])
        self.assertFalse(any("samples" in key or "bins" in key for key in parameters))

    def test_display_range_filters_counts_but_statistics_use_all_samples(self):
        payload = HistChart([0, 1, 2, 100], bins=2, x_range=(0, 2)).generate()
        self.assertEqual(sum(payload["data"][0]["y"]), 3)
        self.assertEqual(payload["layout"]["shapes"][0]["x0"], 25.75)
        self.assertEqual(payload["layout"]["shapes"][1]["x0"], 1.5)

    def test_generate_methods_match_and_constant_samples_work(self):
        chart = HistChart([2, 2, 2], bins=4)
        interactive = chart.generate_parametric()
        del interactive["parametric"]
        self.assertEqual(interactive, chart.generate())
        self.assertEqual(sum(chart.to_figure().data[0].y), 3)
        self.assertEqual(chart.to_figure().layout.shapes[1].x0, 2)

    def test_rejects_invalid_backend_samples_bin_counts_and_ranges(self):
        for samples in ([], [[1, 2]], [True, False], [1, True], ["1", "2"], [float("nan")], [float("inf")], [1 + 2j]):
            with self.subTest(samples=samples), self.assertRaises(ValueError):
                HistChart(samples)
        for options in ({"bins": 0}, {"bins": True}, {"bins": 1.5}, {"bins": 10_001},
                        {"x_range": (1, 1)}, {"y_range": (2, 1)}, {"x_range": (0, float("inf"))}):
            with self.subTest(options=options), self.assertRaises(ValueError):
                HistChart([1, 2, 3], **options)

    def test_large_sample_input_has_compact_output(self):
        samples = np.arange(100_000, dtype=float)
        payload = HistChart(samples, bins=20).generate_parametric()
        self.assertEqual(len(payload["data"][0]["y"]), 20)
        self.assertEqual(sum(payload["data"][0]["y"]), len(samples))
        self.assertEqual(payload["layout"]["shapes"][0]["x0"], 49_999.5)
        self.assertEqual(payload["layout"]["shapes"][1]["x0"], 49_999.5)
        self.assertLess(len(json.dumps(payload)), 20_000)

    def test_python_payload_matches_cross_language_fixture(self):
        config = json.loads((ROOT / "examples/standalone/hist_chart_playground/example.json").read_text(encoding="utf-8"))
        expected = json.loads((ROOT / "tests/integration/fixtures/hist_chart.json").read_text(encoding="utf-8"))
        self.assertEqual(HistChart(**config).generate_parametric(), expected)


if __name__ == "__main__":
    unittest.main()
