"""Loopback-only interface for the ImageGuard feature lab. No persistent uploads."""
from __future__ import annotations

import argparse
import base64
import binascii
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io
import json
import math
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile
import threading
import webbrowser

ROOT = Path(__file__).resolve().parent
PREFIX = "data:image/png;base64,"
LIMIT = 18 * 1024 * 1024  # File limit includes metadata and compression overhead.
MAX_BODY = {"fit": 25 * 1024**2, "trace": 75 * 1024**2}


class Invalid(Exception):
    """Fixed, safe messages only. Do not reflect any request content."""


def save_png(value, destination):
    from PIL import Image

    if not isinstance(value, str) or not value.startswith(PREFIX):
        raise Invalid("Gebruik een PNG-bestand per afbeelding.")
    if len(value) > len(PREFIX) + LIMIT * 4 // 3:
        raise Invalid("Een PNG mag maximaal 18 MiB groot zijn.")
    try:
        raw = base64.b64decode(value[len(PREFIX):], validate=True)
    except (ValueError, binascii.Error):
        raise Invalid("De gecodeerde PNG is beschadigd.") from None
    if (len(raw) < 45 or not raw.startswith(b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR")
            or raw[24] != 8 or raw[25] not in (2, 6)):
        raise Invalid("Gebruik een PNG in 8-bits RGB of RGBA.")
    width = int.from_bytes(raw[16:20], "big")
    height = int.from_bytes(raw[20:24], "big")
    if width != height or not 224 <= width <= 2048:
        raise Invalid("Gebruik vierkante afbeeldingen van 224 t/m 2048 pixels.")
    try:
        with Image.open(io.BytesIO(raw), formats=["PNG"]) as im:
            if (im.size != (width, height) or im.mode not in ("RGB", "RGBA")
                    or im.is_animated or "transparency" in im.info
                    or im.getexif().get(274, 1) != 1):
                raise Invalid("Gebruik een stilstaande PNG zonder transparantie of rotatiemetadata.")
            im.load()
            if im.mode == "RGBA" and im.getextrema()[3] != (255, 255):
                raise Invalid("De afbeelding bevat transparante pixels.")
    except Invalid:
        raise
    except Exception:
        raise Invalid("De PNG kon niet worden gelezen.") from None
    destination.write_bytes(raw)
    return width


def compute(payload, action, directory):
    # All names and commands are fixed here. Clients can supply only in-memory pixels.
    fields = {"source"} if action == "fit" else {"source", "marked", "candidate", "mode"}
    # The shared form can include its last mode selection when only the source is needed.
    if action == "fit" and isinstance(payload, dict) and payload.get("mode") in ("subtle", "seal"):
        payload.pop("mode")
    if not isinstance(payload, dict) or set(payload) != fields:
        raise Invalid("Controleer of alle vereiste afbeeldingen zijn geselecteerd.")
    source = directory / "source.png"
    output = directory / "result"
    size = save_png(payload.pop("source"), source)
    if action == "fit":
        command = [ROOT / "lab.py", source, "--out", output]
    else:
        mode = payload["mode"]
        if mode not in ("seal", "subtle"):
            raise Invalid("Kies het zegel of de gerichte textuur.")
        marked, candidate = directory / "marked.png", directory / "candidate.png"
        if save_png(payload.pop("marked"), marked) != size:
            raise Invalid("Gebruik voor de bron en de gemarkeerde versie dezelfde afmetingen.")
        save_png(payload.pop("candidate"), candidate)
        command = [ROOT / "trace.py", "--source", source, "--clean", source,
                   "--" + mode, marked, "--out", output.with_suffix(".json"), candidate]
    proc = subprocess.run([sys.executable, "-B", *command], cwd=directory,
                          stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                          stderr=subprocess.DEVNULL, timeout=240, check=False)
    if proc.returncode:
        if action == "fit":
            raise Invalid("Berekening mislukt. Controleer de installatie van PyTorch en de beschikbaarheid van de modelgewichten.")
        raise Invalid("Meting mislukt. Controleer de installatie van OpenCV en de afbeeldingen.")
    result = json.loads(output.with_suffix(".json").read_bytes())
    if action == "fit":
        raw = output.with_suffix(".rgb").read_bytes()
        if len(raw) != 3 * size * size or result["psnr_db"] is None:
            raise Invalid("Op deze afbeelding kon geen bruikbaar signaal worden berekend.")
        return dict(ok=True, delta=base64.b64encode(raw).decode("ascii"), psnr=result["psnr_db"])
    row = result["files"][0]
    score = row[mode]
    if not score or not math.isfinite(score["correlation"]):
        raise Invalid("Geen meetbaar verschil. Controleer of de bron en de gemarkeerde versie verschillen.")
    return dict(ok=True, correlation=score["correlation"], alignment=row["geometry"]["ncc_after"],
                blocks=score["occupied_blocks"])


class LocalLab(ThreadingHTTPServer):
    # A Ctrl-C should allow an active job's TemporaryDirectory to be cleaned up.
    daemon_threads = False
    allow_reuse_address = False

    def __init__(self):
        super().__init__(("127.0.0.1", 0), Handler)
        self.host = f"127.0.0.1:{self.server_port}"
        self.origin = "http://" + self.host
        self.prefix = "/" + secrets.token_urlsafe(32) + "/"
        self.worker = threading.Lock()

    def handle_error(self, request, client_address):
        # A disconnected tab should not cause server logs to contain the secret route.
        pass


class Handler(BaseHTTPRequestHandler):
    timeout = 20

    def log_message(self, format, *args):
        pass

    def reply(self, status, payload):
        if isinstance(payload, bytes):
            body, content_type = payload, "text/html; charset=utf-8"
        else:
            body, content_type = json.dumps(payload, allow_nan=False).encode(), "application/json; charset=utf-8"
        self.close_connection = True
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Connection", "close")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Security-Policy",
                         "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
                         "img-src data: blob:; connect-src 'self'; base-uri 'none'; "
                         "frame-ancestors 'none'; form-action 'none'")
        self.end_headers()
        if getattr(self, "command", None) != "HEAD":
            self.wfile.write(body)

    def fail(self, status, message):
        self.reply(status, dict(ok=False, error=message))

    def send_error(self, code, message=None, explain=None):
        self.fail(code, "Ongeldige aanvraag.")

    def local(self):
        # Check the literal request target too. BaseHTTPRequestHandler normalizes //.
        return (self.headers.get_all("Host") == [self.server.host]
                and self.requestline.split()[1] == self.path)

    def do_GET(self):
        if not self.local() or self.path != self.server.prefix:
            return self.fail(404, "Niet gevonden.")
        try:
            page = (ROOT / "lab.html").read_bytes()
        except OSError:
            return self.fail(500, "De lokale labpagina ontbreekt.")
        self.reply(200, page)

    def do_POST(self):
        if not self.local() or self.headers.get_all("Origin") != [self.server.origin]:
            return self.fail(403, "Alleen de lokale labpagina mag dit verzoek doen.")
        action = self.path.removeprefix(self.server.prefix)
        if action not in MAX_BODY or self.path != self.server.prefix + action:
            return self.fail(404, "Niet gevonden.")
        if (self.headers.get_content_type() != "application/json"
                or len(self.headers.get_all("Content-Type", [])) != 1
                or "Transfer-Encoding" in self.headers or "Content-Encoding" in self.headers):
            return self.fail(415, "Alleen ongecomprimeerde JSON is toegestaan.")
        lengths = self.headers.get_all("Content-Length", [])
        if (len(lengths) != 1 or not lengths[0].isascii() or not lengths[0].isdecimal()
                or len(lengths[0]) > 9):
            return self.fail(411, "Geef één geldige berichtlengte op.")
        size = int(lengths[0])
        if not 0 < size <= MAX_BODY[action]:
            return self.fail(413, "De aanvraag is leeg of te groot.")
        if not self.server.worker.acquire(blocking=False):
            return self.fail(409, "Het lab is nog bezig. Probeer het zo opnieuw.")
        try:
            raw = self.rfile.read(size)
            if len(raw) != size:
                raise Invalid("Onvolledige aanvraag.")
            payload = json.loads(raw.decode("utf-8"))
            del raw
            with tempfile.TemporaryDirectory(prefix="imageguard-") as tmp:
                result = compute(payload, action, Path(tmp))
        except Invalid as exc:
            return self.fail(422, str(exc))
        except (json.JSONDecodeError, UnicodeError, RecursionError, ValueError):
            return self.fail(400, "De aanvraag is niet leesbaar.")
        except subprocess.TimeoutExpired:
            return self.fail(504, "De lokale berekening duurde langer dan vier minuten.")
        except Exception:
            return self.fail(500, "De lokale verwerking is mislukt. Controleer de installatie.")
        finally:
            self.server.worker.release()
        self.reply(200, result)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    with LocalLab() as server:
        url = server.origin + server.prefix
        print(url, flush=True)
        if not args.no_browser:
            threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
