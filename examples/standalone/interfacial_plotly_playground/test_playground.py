from __future__ import annotations

import json
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from server import CONFIG_PATH, PlaygroundHandler, ThreadingHTTPServer


class PlotlyPlaygroundTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        class QuietHandler(PlaygroundHandler):
            def log_message(self, *_args) -> None:
                pass

        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f"http://127.0.0.1:{cls.server.server_address[1]}"

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=3)

    def post(self, path: str, config: dict) -> dict:
        request = Request(
            self.url + path,
            headers={"Content-Type": "application/json"},
            data=json.dumps(config).encode("utf-8"),
        )
        with urlopen(request, timeout=5) as response:
            return json.load(response)

    def test_serves_page_example_bundle_and_compiled_renderer(self) -> None:
        expected_content = {
            "/": b"Playgrounds",
            "/interfacial/plotly": b"Playground interfacial Plotly",
            "/interfacial/svg": b"Interfacial SVG Playground",
            "/shared/line_chart.js": b"updateParameters",
            "/shared/bar_series.mjs": b"addBarSeries",
            "/shared/form_errors.mjs": b"validateNativeValues",
            "/shared/form_errors.css": b"aria-invalid",
            "/shared/line_chart.css": b".workspace",
            "/app.js": b"updateParameters",
            "/api/example": b"Bentheimer",
            "/vendor/plotly.js": b"plotly.js v",
            "/typescript/index.js": b"PlotlyRenderer",
            "/typescript/renderers/plotly/PlotlyRenderer.js": b"class PlotlyRenderer",
        }
        for path, content in expected_content.items():
            with self.subTest(path=path), urlopen(self.url + path, timeout=5) as response:
                self.assertIn(content, response.read())

    def test_static_and_parametric_routes_return_matching_plotly_figures(self) -> None:
        config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        static = self.post("/api/plotly", config)
        parametric = self.post("/api/plotly/parametric", config)

        self.assertEqual(set(static), {"data", "layout", "config"})
        self.assertTrue(static["data"])
        contract = parametric.pop("parametric")
        self.assertEqual(parametric, static)
        self.assertEqual(contract["format"], "lmmp-parametric-plotly")
        self.assertEqual(contract["document"]["parameters"]["theta"]["value"], 45)

    def test_line_chart_pages_load_their_own_parametric_figures(self) -> None:
        for graph, series_count in (("line", 2), ("pc", 1), ("krel", 2), ("bar", 2), ("hist", 1)):
            with self.subTest(graph=graph):
                with urlopen(f"{self.url}/{graph}", timeout=4) as page:
                    markup = page.read()
                    self.assertIn(b"/shared/line_chart.js", markup)
                    self.assertIn(f'data-chart="{graph}"'.encode(), markup)
                    self.assertIn(b"/shared/line_chart.css", markup)
                with urlopen(f"{self.url}/api/{graph}/parametric", timeout=4) as response:
                    payload = json.load(response)
                self.assertEqual(len(payload["data"]), series_count)
                self.assertIn("parameters", payload["parametric"])
                self.assertEqual("phase" in payload["parametric"]["parameters"], graph in {"pc", "krel"})
                if graph in {"pc", "krel"}:
                    self.assertEqual(payload["parametric"]["parameters"]["phase"]["value"], "água")

    def test_index_links_to_each_chart_and_svg_endpoint_is_available(self) -> None:
        with urlopen(self.url + "/", timeout=4) as response:
            index = response.read()
        for path in ("/line", "/pc", "/krel", "/bar", "/hist", "/interfacial/plotly", "/interfacial/svg"):
            self.assertIn(f'href="{path}"'.encode(), index)
        payload = self.post("/api/svg", json.loads(CONFIG_PATH.read_text(encoding="utf-8")))
        self.assertEqual(payload["format"], "lmmp-parametric-svg")

    def test_histogram_endpoint_uses_aggregates_and_a_mean_marker(self) -> None:
        with urlopen(self.url + "/api/hist/parametric", timeout=4) as response:
            payload = json.load(response)
        parameters = payload["parametric"]["parameters"]
        self.assertNotIn("document", payload["parametric"])
        self.assertFalse(any("samples" in key for key in parameters))
        self.assertNotIn("series.distribution.values", parameters)
        self.assertNotIn("histogram.bin_edges", parameters)
        self.assertEqual(parameters["histogram.statistic"]["options"], ["mean", "median"])
        self.assertEqual(len(payload["layout"]["shapes"]), 2)
        self.assertTrue(payload["layout"]["shapes"][0]["visible"])
        self.assertFalse(payload["layout"]["shapes"][1]["visible"])
        self.assertEqual(payload["layout"]["xaxis"]["type"], "linear")
        self.assertEqual(payload["layout"]["yaxis"]["type"], "linear")

    def test_invalid_histogram_backend_input_returns_json_error(self) -> None:
        with patch("_shared.plotly_server.hist_example", side_effect=ValueError("Histogram bins must be an integer.")):
            with self.assertRaises(HTTPError) as captured:
                urlopen(self.url + "/api/hist/parametric", timeout=4)
        self.assertEqual(captured.exception.code, 422)
        self.assertIn("bins", json.load(captured.exception)["error"])

    def test_static_route_uses_updated_values(self) -> None:
        config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        config["angles"]["theta"] = 35
        config["rock"]["name"] = "Arenito"

        payload = self.post("/api/plotly", config)

        labels = {annotation["text"] for annotation in payload["layout"]["annotations"]}
        self.assertIn("Arenito", labels)
        self.assertIn("θ = 35°", labels)

    def test_rejects_invalid_contact_angle_order_for_both_routes(self) -> None:
        config = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        config["angles"]["theta_advancing"] = 10

        for endpoint in ("/api/plotly", "/api/plotly/parametric"):
            with self.subTest(endpoint=endpoint), self.assertRaises(HTTPError) as captured:
                self.post(endpoint, config)
            self.assertEqual(captured.exception.code, 422)
            self.assertIn("error", json.loads(captured.exception.read()))


if __name__ == "__main__":
    unittest.main()
