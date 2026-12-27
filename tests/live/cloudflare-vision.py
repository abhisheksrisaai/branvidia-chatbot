"""One bounded synthetic image check for the configured Cloudflare Gemma model."""

import base64
import io
import json
import os
import re
import urllib.request

from PIL import Image, ImageDraw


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
model = local_value("AI_CHAT_MODEL") or "@cf/google/gemma-4-26b-a4b-it"
if not re.fullmatch(r"[a-fA-F0-9]{32}", account) or not token:
    raise SystemExit("BLOCKED: valid Cloudflare credentials are required")
if not re.fullmatch(r"@cf/[a-z0-9][a-z0-9./_-]{0,119}", model):
    raise SystemExit("BLOCKED: valid Cloudflare model is required")

image = Image.new("RGB", (512, 400), "white")
draw = ImageDraw.Draw(image)
draw.ellipse((40, 70, 190, 220), fill="red")
draw.ellipse((300, 70, 450, 220), fill="red")
draw.rectangle((195, 260, 315, 380), fill="blue")
output = io.BytesIO()
image.save(output, format="PNG")
data_url = "data:image/png;base64," + base64.b64encode(output.getvalue()).decode()

request = urllib.request.Request(
    f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/v1/chat/completions",
    data=json.dumps(
        {
            "model": model,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": "This is a synthetic image. How many red circles are visible? Answer with only the number.",
                        },
                        {"type": "image_url", "image_url": {"url": data_url}},
                    ],
                }
            ],
            "max_tokens": 512,
        }
    ).encode(),
    headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    method="POST",
)
with urllib.request.urlopen(request, timeout=40) as response:
    result = json.load(response)
answer = result.get("choices", [{}])[0].get("message", {}).get("content") or ""
passed = bool(re.search(r"\b(2|two)\b", answer.lower()))
print(json.dumps({"status": "PASS" if passed else "FAIL", "model": model, "answer": answer}))
if not passed:
    raise SystemExit(1)
