import sys
import json
import struct
import subprocess
import os
import shutil

MAX_URLS = 500
MAX_ARG_CHARS = 30000


def read_message():
    raw_length = sys.stdin.buffer.read(4)
    if not raw_length or len(raw_length) < 4:
        return None
    message_length = struct.unpack('<I', raw_length)[0]
    message = sys.stdin.buffer.read(message_length).decode('utf-8')
    return json.loads(message)


def send_message(message_dict):
    encoded = json.dumps(message_dict).encode('utf-8')
    sys.stdout.buffer.write(struct.pack('<I', len(encoded)))
    sys.stdout.buffer.write(encoded)
    sys.stdout.buffer.flush()


def is_valid_url(url):
    if not isinstance(url, str):
        return False
    lower = url.strip().lower()
    return lower.startswith(('http://', 'https://', 'ftp://', 'file:///'))


def find_windows_edge():
    if sys.platform != 'win32':
        return None

    candidates = []
    for env_name in ('PROGRAMFILES(X86)', 'PROGRAMFILES', 'LOCALAPPDATA'):
        base = os.environ.get(env_name)
        if base:
            candidates.append(os.path.join(base, 'Microsoft', 'Edge', 'Application', 'msedge.exe'))

    for candidate in candidates:
        if os.path.isfile(candidate):
            return candidate

    return shutil.which('msedge')


def chunk_urls(urls):
    """Keep each command line below the Windows argument limit."""
    chunks = []
    current = []
    current_len = 0
    for url in urls:
        if current and current_len + len(url) + 1 > MAX_ARG_CHARS:
            chunks.append(current)
            current = []
            current_len = 0
        current.append(url)
        current_len += len(url) + 1
    if current:
        chunks.append(current)
    return chunks


def launch_edge(urls, new_window=False):
    edge_exe = find_windows_edge() if sys.platform == 'win32' else None

    first_chunk = True
    for chunk in chunk_urls(urls):
        if sys.platform == 'win32':
            if edge_exe:
                args = [edge_exe]
            else:
                args = ['cmd.exe', '/c', 'start', '', 'msedge']
            if new_window and first_chunk:
                args.append('--new-window')
            args.extend(chunk)
            subprocess.Popen(args, shell=False, close_fds=True)
        elif sys.platform == 'darwin':
            args = ['open', '-a', 'Microsoft Edge']
            if new_window and first_chunk:
                args.extend(['--args', '--new-window'])
            args.extend(chunk)
            subprocess.Popen(args)
        else:
            exe = shutil.which('microsoft-edge') or shutil.which('microsoft-edge-stable') or 'microsoft-edge'
            args = [exe]
            if new_window and first_chunk:
                args.append('--new-window')
            args.extend(chunk)
            subprocess.Popen(args)
        first_chunk = False


def main():
    while True:
        try:
            msg = read_message()
            if msg is None:
                break

            if msg.get('ping'):
                send_message({"status": "ok", "message": "pong"})
                continue

            raw_urls = msg.get('urls')
            if raw_urls is None:
                raw_urls = [msg.get('url')] if msg.get('url') else []

            if not isinstance(raw_urls, list):
                send_message({"status": "error", "message": "Invalid urls payload"})
                continue

            urls = [url.strip() for url in raw_urls if is_valid_url(url)]
            urls = urls[:MAX_URLS]

            if not urls:
                send_message({"status": "error", "message": "No valid URL provided"})
                continue

            launch_edge(urls, new_window=bool(msg.get('newWindow', False)))
            send_message({
                "status": "ok",
                "count": len(urls),
                "newWindow": bool(msg.get('newWindow', False)),
                "url": urls[0]
            })
        except Exception as e:
            try:
                send_message({"status": "error", "message": str(e)})
            except Exception:
                pass
            break


if __name__ == '__main__':
    main()
