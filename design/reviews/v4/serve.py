"""Isolated review server. Never starts or changes the production Next app."""
import http.server
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
REVIEW = Path(__file__).resolve().parent

class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        relative = super().translate_path(path)
        local = Path(relative).relative_to(Path.cwd())
        if local.parts and local.parts[0] in ('assets', 'fonts'):
            shared = ROOT / 'public' / local
            if shared.is_file():
                return str(shared)
        return str(REVIEW / local)

os.chdir(REVIEW)
http.server.ThreadingHTTPServer(('0.0.0.0', int(os.environ.get('REVIEW_PORT', '4440'))), Handler).serve_forever()
