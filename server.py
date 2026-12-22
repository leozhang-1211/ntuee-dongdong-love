"""零相依本機預覽伺服器：同時印出本機網址與區網 IP，方便同 Wi-Fi 的朋友用手機或電腦連線遊玩。"""
import functools
import http.server
import socket
import socketserver
from pathlib import Path

PORT = 8000
ROOT = Path(__file__).resolve().parent


def _lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


def main():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    with ReusableTCPServer(("0.0.0.0", PORT), handler) as httpd:
        ip = _lan_ip()
        print("==================================================")
        print("  《董董追愛大作戰》本機預覽伺服器已啟動！")
        print(f"  電腦開啟： http://localhost:{PORT}")
        print(f"  朋友手機（同 Wi-Fi）： http://{ip}:{PORT}")
        print("  按 Ctrl+C 停止伺服器")
        print("==================================================")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n已停止伺服器。")


if __name__ == "__main__":
    main()
