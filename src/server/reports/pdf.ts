import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { AnalysisReport } from "@/contracts/analysis";
import { reportSections } from "@/content/company";
import { optimizationScore } from "@/lib/report/score";

/** No remote fetch or HTML interpretation occurs during export. */
export async function createReportPdf(report: AnalysisReport): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  document.setTitle(`${report.profile.title} - Branvidia report`);
  document.setAuthor("Branvidia business assistant");
  const subsets = ["latin", "latin-ext", "cyrillic", "cyrillic-ext", "greek", "vietnamese", "extra"];
  const fonts = await Promise.all(subsets.map(async subset => document.embedFont(await readFile(path.join(process.cwd(), "public", "fonts", `manrope-${subset}-400.ttf`)), { subset: false })));
  const supported = fonts.map(font => new Set(font.getCharacterSet()));
  const choose = (char: string): PDFFont => fonts[supported.findIndex(set => set.has(char.codePointAt(0)!))] || fonts[0];
  let escaped = false;
  const safe = (value: string) => Array.from(value.replace(/[\u0000-\u0008\u000b-\u001f]/g, " ")).map(char => {
    if (char === "\n" || char === "\r" || supported.some(set => set.has(char.codePointAt(0)!))) return char;
    escaped = true; return `[U+${char.codePointAt(0)!.toString(16).toUpperCase()}]`;
  }).join("");
  const logo = await document.embedPng(await readFile(path.join(process.cwd(), "public", "brand", "branvidia-wordmark.png")));
  let page: PDFPage; let y = 0;
  const margin = 44, width = 507;
  function newPage() { page = document.addPage([595, 842]); y = 730; page.drawImage(logo, { x: margin, y: 798 - 105 * logo.height / logo.width, width: 105, height: 105 * logo.height / logo.width }); }
  newPage();
  function line(value: string, size: number, heading = false) {
    if (y < 54 + size) newPage();
    let x = margin;
    for (const char of Array.from(value)) { const font = choose(char); page.drawText(char, { x, y, size, font, color: heading ? rgb(.25, .1, .47) : rgb(.15, .13, .19) }); x += font.widthOfTextAtSize(char, size); }
    y -= size * 1.55;
  }
  function text(value: string, size = 10, heading = false) {
    if (heading && y < 110) newPage();
    for (const paragraph of safe(value).split(/\r?\n/)) {
      let buffer = "", used = 0;
      for (const token of paragraph.split(/(\s+)/)) {
        const tokenWidth = Array.from(token).reduce((total, char) => total + choose(char).widthOfTextAtSize(char, size), 0);
        if (used + tokenWidth > width && buffer.trim()) { line(buffer.trimEnd(), size, heading); buffer = ""; used = 0; }
        for (const char of Array.from(token)) { const next = choose(char).widthOfTextAtSize(char, size); if (used + next > width && buffer) { line(buffer.trimEnd(), size, heading); buffer = ""; used = 0; } if (!buffer && /\s/.test(char)) continue; buffer += char; used += next; }
      }
      if (buffer) line(buffer.trimEnd(), size, heading); else y -= 4;
    }
    y -= 6;
  }
  text(report.profile.title, 21, true);
  text(report.source === "demo" ? "Fictional demo data. No Google profile was accessed for this report." : "Authorized Google data. Recommendations and replies are drafts only.", 11);
  text(`Generated ${report.generatedAt} | ${report.coverage.reviews} reviews | ${report.coverage.photosAnalyzed}/${report.coverage.photosAvailable} images inspected`);
  if (report.coverage.warnings?.length) text(`Coverage limitations: ${report.coverage.warnings.join(" ")}`);
  const score = optimizationScore(report);
  text("Optimization summary", 15, true);
  text(`Profile readiness score: ${score.value === null ? "Unavailable" : `${score.value}/100`}. Assessed weight: ${score.coverage}/100.`);
  text(score.explanation);
  for (const check of score.checks) text(`${check.label}: ${check.points === null ? "Unknown" : `${check.points}/${check.possible}`} - ${check.explanation}`, 9);
  for (const [index, findings] of Object.values(report.sections).entries()) {
    text(reportSections[index], 15, true);
    for (const finding of findings) { text(finding.text); text(`Evidence: ${finding.evidence.join(", ")}`, 8); }
  }
  text("Source evidence", 15, true);
  text(`Profile: ${report.profile.title}\n${report.profile.category || "Category unavailable"}\n${report.profile.address || "Address unavailable"}\n${report.profile.description || "Description unavailable"}`);
  for (const review of report.reviews) text(`${review.id} | ${review.rating}/5 | ${review.date}\n${review.text}`);
  for (const photo of report.photos) text(`${photo.id}: ${photo.caption}\n${report.source === "demo" ? "Fictional illustration" : "Google owner-media sample"}`);
  if (escaped) text("Export font note: unsupported characters are preserved as U+ code points. The attached report.json retains the exact original Unicode text.", 9);
  await document.attach(Buffer.from(JSON.stringify(report, null, 2)), "report.json", { mimeType: "application/json", description: "Original validated report and evidence snapshot" });
  const pages = document.getPages();
  pages.forEach((item, index) => item.drawText(`${index + 1} / ${pages.length}`, { x: margin, y: 28, size: 8, font: fonts[0], color: rgb(.4, .37, .44) }));
  return document.save();
}
