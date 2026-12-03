"""Finish the fourth take using its registered garden plate and foreground matte."""
from pathlib import Path
import subprocess

import cv2
import numpy as np

from repair_hands import restore_hands

SHOT = Path(__file__).resolve().parent
FIRST_COMPOSITE = 62
SIZE = (1920, 1080)


def save_web_poster(film, poster):
    # Decode the tagged BT.709 matrix in the same gate as the two web video layers.
    pixels = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(film), "-frames:v", "1",
                                      "-pix_fmt", "bgr24", "-f", "rawvideo", "-"])
    frame = np.frombuffer(pixels, np.uint8).reshape(1080, 2560, 3)
    if not cv2.imwrite(str(poster), frame, [cv2.IMWRITE_WEBP_QUALITY, 95]):
        raise OSError("Could not write opening poster")


def ease(value):
    value = min(1.0, max(0.0, value))
    return value * value * (3 - 2 * value)


def finish():
    master = SHOT / "rise-edited.mp4"
    garden = cv2.imread(str(SHOT / "finishing/garden.png"))
    height, width = garden.shape[:2]
    y, x = np.indices((height, width), dtype=np.float32)
    depth = np.clip((y / height - .50) / .47, 0, 1)
    depth = depth * depth * (3 - 2 * depth)
    take = cv2.VideoCapture(str(SHOT / "magi-2-original.mp4"))
    mattes = cv2.VideoCapture(str(SHOT / "finishing/foreground.mkv"))
    encoder = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", "1920x1080",
               "-r", "25", "-i", "-", "-an", "-vf", "scale=iw:ih:out_color_matrix=bt709,format=yuv420p",
               "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
               "-c:v", "libx264", "-crf", "16", "-preset", "fast", "-movflags", "+faststart", str(master)]
    if not take.isOpened() or not mattes.isOpened():
        raise ValueError("Missing source take or matte")
    frame_count = int(take.get(cv2.CAP_PROP_FRAME_COUNT))
    if frame_count - FIRST_COMPOSITE != int(mattes.get(cv2.CAP_PROP_FRAME_COUNT)):
        raise ValueError("The foreground matte and take have different durations")
    with subprocess.Popen(encoder, stdin=subprocess.PIPE) as process:
        for number in range(frame_count):
            ok, frame = take.read()
            if not ok or frame.shape[1::-1] != SIZE:
                raise ValueError(f"Unreadable production frame {number}")
            if number >= FIRST_COMPOSITE:
                ok, matte = mattes.read()
                if not ok:
                    raise ValueError(f"Missing foreground matte at frame {number}")
                elapsed = number - FIRST_COMPOSITE
                pullback = ease(elapsed / 72)
                # Nearby ground recedes a little faster than the facade. The bench and soil share the same move.
                scale = 1 - pullback * (.019 + .018 * depth)
                # A small reframe keeps the two outer relatives visible beside the shoulders.
                map_x = (x - width * .51) / scale + width * (.51 + .022 * pullback)
                map_y = (y - height * .53) / scale + height * .53
                background = cv2.remap(garden, map_x, map_y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)
                background = np.uint8(background * (1 - .40 * pullback))
                if pullback > .003:
                    background = cv2.GaussianBlur(background, (0, 0), max(.1, 5.5 * pullback))
                background = cv2.resize(background, SIZE, interpolation=cv2.INTER_CUBIC)
                coverage = cv2.resize(matte[:, :, 0], SIZE, interpolation=cv2.INTER_LINEAR) / np.float32(255)
                restore_hands(frame, coverage, number)
                replace = ((1 - coverage) * ease(elapsed / 6))[:, :, None]
                frame = np.uint8(np.rint(frame * (1 - replace) + background * replace))
            process.stdin.write(frame.tobytes())
        process.stdin.close()
        if process.wait():
            raise RuntimeError("Master encoding failed")
    take.release()
    mattes.release()

    # Provide side scenery for ultra-wide screens without cropping the actor's hands.
    web = SHOT / "site-demo"
    pending = web / "rise.pending.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(master), "-an",
                    "-vf", "pad=2560:1080:320:0,fillborders=left=320:right=320:mode=reflect",
                    "-c:v", "libx264", "-crf", "18", "-preset", "fast", "-g", "6", "-keyint_min", "6",
                    "-sc_threshold", "0", "-movflags", "+faststart", str(pending)], check=True)
    save_web_poster(pending, web / "rise-first.webp")
    pending.replace(web / "rise.mp4")


if __name__ == "__main__":
    finish()
