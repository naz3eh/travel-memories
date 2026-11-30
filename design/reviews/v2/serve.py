"""Serve only the static design review, not notes or Figma session files."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, unquote

class ReviewHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = unquote(urlsplit(self.path).path)
        allowed = path in {'/', '/index.html', '/prototype.css', '/prototype.js', '/scenes.json'} or (path.startswith('/assets/') and path.lower().endswith(('.svg', '.png', '.jpg', '.jpeg', '.webp', '.woff2', '.json')))
        allowed = allowed or (path.startswith('/exports/figma-ready/') and path.endswith('.svg')) or (path.startswith('/exports/share/') and path.endswith('.png'))
        if '..' in path.split('/') or not allowed:
            self.send_error(404)
            return
        super().do_GET()

if __name__ == '__main__':
    ThreadingHTTPServer(('0.0.0.0', int(os.environ.get('REVIEW_PORT', '4173'))), ReviewHandler).serve_forever()
