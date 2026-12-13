from __future__ import annotations

import json
import threading
import unittest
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
            "/": b"Playground interfacial Plotly",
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
