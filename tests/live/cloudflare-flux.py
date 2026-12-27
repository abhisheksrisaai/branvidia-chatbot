"""Bounded Aura-to-Flux synthetic speech recognition check. Requires websockets."""

import asyncio
import io
import json
import os
import re
import time
import urllib.request
import wave

from websockets.asyncio.client import connect


def local_value(key: str) -> str:
    if value := os.environ.get(key):
        return value
    with open(".env.local", encoding="utf-8") as source:
        for line in source:
            if line.startswith(f"{key}="):
                return line.split("=", 1)[1].strip().strip('"\'')
    return ""


account = local_value("CLOUDFLARE_ACCOUNT_ID")
token = local_value("CLOUDFLARE_API_TOKEN")
if not re.fullmatch(r"[a-fA-F0-9]{32}", account) or not token:
    raise SystemExit("BLOCKED: valid Cloudflare credentials are required")

phrase = "Our local fruit shop sells oranges."
request = urllib.request.Request(
    f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/@cf/deepgram/aura-1",
    data=json.dumps(
        {
            "text": phrase,
            "speaker": "luna",
            "encoding": "linear16",
            "container": "wav",
            "sample_rate": 16000,
        }
    ).encode(),
    headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    method="POST",
)
with urllib.request.urlopen(request, timeout=30) as response:
    audio = response.read()
with wave.open(io.BytesIO(audio)) as wav:
    rate = wav.getframerate()
    channels = wav.getnchannels()
    sample_width = wav.getsampwidth()
    pcm = wav.readframes(wav.getnframes())
if rate != 16000 or channels != 1 or sample_width != 2:
    raise SystemExit("FAIL: Aura PCM format did not match Flux input")


async def main() -> None:
    url = (
        f"wss://api.cloudflare.com/client/v4/accounts/{account}/ai/run/"
        "@cf/deepgram/flux?encoding=linear16&sample_rate=16000&eot_timeout_ms=1200&keyterm=fruit"
    )
    events: list[str] = []
    transcript = ""
    async with connect(
        url,
        additional_headers={"Authorization": f"Bearer {token}"},
        open_timeout=15,
        close_timeout=2,
        max_size=1_000_000,
    ) as socket:

        async def send_audio() -> None:
            # Feed audio in real time, then enough silence for end-of-turn detection.
            for source in (pcm, bytes(16000 * 2 * 2)):
                for offset in range(0, len(source), 640):
                    await socket.send(source[offset : offset + 640])
                    await asyncio.sleep(0.02)

        producer = asyncio.create_task(send_audio())
        deadline = time.monotonic() + 20
        try:
            while time.monotonic() < deadline:
                try:
                    raw = await asyncio.wait_for(socket.recv(), timeout=3)
                except TimeoutError:
                    if producer.done():
                        break
                    continue
                if not isinstance(raw, str):
                    continue
                event = json.loads(raw)
                event_name = event.get("event") or event.get("type")
                if event_name:
                    events.append(event_name)
                if event.get("transcript"):
                    transcript = event["transcript"]
                if event_name == "EndOfTurn":
                    break
        finally:
            await producer

    passed = "fruit" in transcript.lower() and "orange" in transcript.lower()
    print(
        json.dumps(
            {
                "status": "PASS" if passed else "FAIL",
                "model": "@cf/deepgram/flux",
                "transcript": transcript,
                "events": events[-10:],
                "audio_seconds": round(len(pcm) / (rate * sample_width), 2),
            }
        )
    )
    if not passed:
        raise SystemExit(1)


asyncio.run(main())
