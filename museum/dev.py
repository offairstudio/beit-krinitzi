"""Open the local museum edition from a fresh or existing checkout."""

import os
from pathlib import Path
import subprocess
import sys
import urllib.request
import webbrowser

HERE = Path(__file__).resolve().parent
PYTHON = HERE / ".venv/bin/python"
URL = "http://127.0.0.1:8766/"
os.chdir(HERE)
os.environ["MUSEUM_ENV"] = "local"


def run(*args):
    subprocess.run([str(PYTHON), *args], check=True)


if __name__ == "__main__":
    try:
        with urllib.request.urlopen(URL, timeout=2) as response:
            if "בית קריניצי" in response.read(12000).decode():
                webbrowser.open(URL)
                sys.exit(0)
    except OSError:
        pass
    if not PYTHON.exists():
        subprocess.run([sys.executable, "-m", "venv", ".venv"], check=True)
        run("-m", "pip", "install", "-r", "requirements.txt")
    run("manage.py", "migrate", "--noinput")
    run("manage.py", "seed_museum")
    import threading

    threading.Timer(1.5, lambda: webbrowser.open(URL)).start()
    run("manage.py", "runserver", "127.0.0.1:8766", "--noreload")
