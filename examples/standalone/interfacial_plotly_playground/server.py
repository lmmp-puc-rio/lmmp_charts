"""Entry point for the interfacial playground and the shared Plotly server."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from _shared.plotly_server import CONFIG_PATH, PlaygroundHandler, ThreadingHTTPServer, main  # noqa: E402


if __name__ == "__main__":
    main()
