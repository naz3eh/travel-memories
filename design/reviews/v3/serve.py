import http.server
import os
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
http.server.ThreadingHTTPServer(('0.0.0.0',int(os.environ.get('REVIEW_PORT','4320'))),http.server.SimpleHTTPRequestHandler).serve_forever()
