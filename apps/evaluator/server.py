"""Trusted evaluation gateway. Run on a separate worker host behind TLS.

Learner SQL runs only in a new, restricted container. Never run this gateway
inside the API host or mount API/database credentials on the worker host.
"""
import hmac
import json
import os
import subprocess
import threading
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

TOKEN = os.environ.get('LEARNING_EVALUATOR_TOKEN', '')
IMAGE = os.environ.get('LEARNING_EVALUATOR_IMAGE', 'hailmary-sql-evaluator:reviewed')
SLOTS = threading.BoundedSemaphore(2)
IDENTITY = ('jobId', 'ownerId', 'enrollmentId', 'taskId', 'taskVersion', 'requestId')


def execute(payload):
    name = 'hm-eval-' + uuid.uuid4().hex
    args = ['docker', 'run', '--rm', '--name', name, '--network', 'none',
            '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
            '--pids-limit', '32', '--memory', '128m', '--memory-swap', '128m',
            '--cpus', '0.5', '--user', '65532:65532', '--tmpfs',
            '/tmp:rw,noexec,nosuid,size=16m', '--log-driver', 'none', '-i', IMAGE]
    try:
        # File-backed bounded output avoids capturing unbounded worker output in RAM.
        import tempfile
        with tempfile.TemporaryFile() as output:
            process = subprocess.run(args, input=json.dumps({k: payload[k] for k in ('query', 'reference', 'fixtures')}).encode(),
                                     stdout=output, stderr=subprocess.DEVNULL, timeout=5, check=True)
            output.seek(0)
            raw = output.read(128001)
            if len(raw) > 128000 or process.returncode:
                raise ValueError('Worker result limit')
            return json.loads(raw)
    finally:
        # Remove only this server-generated container, including after timeout.
        try:
            subprocess.run(['docker', 'rm', '-f', name], stdout=subprocess.DEVNULL,
                           stderr=subprocess.DEVNULL, timeout=3, check=False)
        except (OSError, subprocess.SubprocessError):
            pass


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(3)

    def log_message(self, *_args):
        pass  # Never log bearer tokens, private work or hidden references.

    def reply(self, code, data):
        raw = json.dumps(data).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_POST(self):
        self.connection.settimeout(3)
        if self.path != '/evaluate' or not hmac.compare_digest(self.headers.get('Authorization', ''), 'Bearer ' + TOKEN):
            self.reply(403, {'ok': False})
            return
        if not SLOTS.acquire(blocking=False):
            self.reply(503, {'ok': False})
            return
        try:
            if self.headers.get('Transfer-Encoding') or len(self.headers.get_all('Content-Length', [])) != 1:
                raise ValueError('Fixed bounded body required')
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 100000:
                raise ValueError('Bounded request required')
            payload = json.loads(self.rfile.read(size))
            if not isinstance(payload, dict) or any(not isinstance(payload.get(k), str) or not 1 <= len(payload[k]) <= 200 for k in IDENTITY):
                raise ValueError('Job identity required')
            for key in ('jobId', 'ownerId', 'enrollmentId', 'requestId'):
                uuid.UUID(payload[key])
            if any(not isinstance(payload.get(k), str) or not 1 <= len(payload[k]) <= 6000 for k in ('query', 'reference')):
                raise ValueError('Bounded SQL required')
            if not isinstance(payload.get('fixtures'), list) or not 1 <= len(payload['fixtures']) <= 10:
                raise ValueError('Bounded fixture sets required')
            result = execute(payload)
            self.reply(200, {**result, **{k: payload[k] for k in IDENTITY}})
        except (ValueError, TypeError, KeyError, OSError, subprocess.SubprocessError):
            self.reply(503, {'ok': False})
        finally:
            SLOTS.release()


class BoundedServer(ThreadingHTTPServer):
    daemon_threads = True
    connections = threading.BoundedSemaphore(8)

    def process_request(self, request, address):
        if not self.connections.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, address)
        except BaseException:
            self.connections.release()
            raise

    def process_request_thread(self, request, address):
        try:
            super().process_request_thread(request, address)
        finally:
            self.connections.release()


if __name__ == '__main__':
    if len(TOKEN) < 32:
        raise SystemExit('A server-provisioned token of at least 32 characters is required.')
    server = BoundedServer((os.environ.get('LEARNING_EVALUATOR_BIND', '127.0.0.1'),
                                 int(os.environ.get('LEARNING_EVALUATOR_PORT', '4460'))), Handler)
    server.serve_forever()
