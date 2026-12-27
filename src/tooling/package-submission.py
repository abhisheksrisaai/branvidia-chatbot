"""Create a source-only archive using an explicit allowlist; never zip the working directory."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import re

root = Path(__file__).resolve().parents[2]
files = ["LICENSE", "README.md", "THIRD_PARTY_NOTICES.md", "package.json", "package-lock.json", ".env.example", ".gitignore", ".prettierignore", "next.config.ts", "next-env.d.ts", "tsconfig.json", "eslint.config.mjs", "postcss.config.mjs", "playwright.config.ts", "vitest.config.ts"]
for directory in ["src", "public", "tests", "docs"]:
    files += [str(p.relative_to(root)) for p in (root / directory).rglob("*") if p.is_file() and not p.is_symlink() and "__pycache__" not in p.parts]
files += ["research/Branvidia Internship Task.pdf", "research/branvidia-business-research.md"]
for name in files:
    path = root / name
    if path.is_symlink() or not path.is_file():
        raise SystemExit("Submission contains a missing file or symlink; inspect the source allowlist.")
    if any(part in {".data", "node_modules", ".git", ".env.local"} or part.startswith(".next") for part in path.relative_to(root).parts):
        raise SystemExit("Private/runtime file refused by submission allowlist.")
for line in (root / ".env.example").read_text().splitlines():
    if "=" not in line or line.lstrip().startswith("#"):
        continue
    key, value = line.split("=", 1)
    if re.search(r"(?:_KEY|_TOKEN|_SECRET)$", key) and value.strip():
        raise SystemExit("Secret values must be empty in .env.example before packaging.")
output = root / "artifacts" / "branvidia-submission.zip"
output.parent.mkdir(exist_ok=True)
with ZipFile(output, "w", ZIP_DEFLATED) as archive:
    for name in sorted(set(files)):
        archive.write(root / name, "branvidia-assistant/" + name)
print(f"Created source-only archive: {output.relative_to(root)} ({len(set(files))} files). No local environment, database, dependency or build directories included.")
