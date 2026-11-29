import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

function watermarkSize(name: string, width: number, height: number) {
  const diagonal = Math.sqrt(width * width + height * height);
  return Math.max(18, Math.min(46, diagonal / Math.max(name.length * 1.25, 12)));
}

function formatIst(timestamp: string) {
  const value = new Date(timestamp);
  const date = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Kolkata" }).format(value);
  const time = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).format(value);
  return `${date} | ${time} IST`;
}

/** Edits the loaded document in place so every original page and its sequence are retained. */
export async function personalizePdf(source: Buffer, companyName: string, timestamp: string, context?: { societyName: string; tenderReference: string }) {
  const pdf = await PDFDocument.load(source, { ignoreEncryption: false });
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pages = pdf.getPages();
  const cleanName = companyName.trim();
  const timestampLabel = formatIst(timestamp);

  for (const page of pages) {
    const { width, height } = page.getSize();
    const header = `ISSUED TO: ${cleanName}`;
    const headerSize = Math.min(13, Math.max(9, width / 48));
    const headerWidth = bold.widthOfTextAtSize(header, headerSize);
    page.drawText(header, { x: Math.max(12, (width - headerWidth) / 2), y: Math.max(12, height - 18), size: headerSize, font: bold, color: rgb(0.12, 0.16, 0.22) });
    const sourceLabel = context ? `Society: ${context.societyName.slice(0, 90)}` : "Downloaded from atlasconsultant.in";
    const sourceWidth = regular.widthOfTextAtSize(sourceLabel, 7.5);
    page.drawText(sourceLabel, { x: Math.max(12, (width - sourceWidth) / 2), y: Math.max(5, height - 29), size: 7.5, font: regular, color: rgb(0.3, 0.34, 0.4) });
    if (context) {
      const referenceLabel = `Tender Reference: ${context.tenderReference.slice(0, 70)}`;
      const referenceWidth = regular.widthOfTextAtSize(referenceLabel, 7.5);
      page.drawText(referenceLabel, { x: Math.max(12, (width - referenceWidth) / 2), y: Math.max(5, height - 39), size: 7.5, font: regular, color: rgb(0.3, 0.34, 0.4) });
    }
    page.drawLine({ start: { x: 12, y: Math.max(2, height - 35) }, end: { x: width - 12, y: Math.max(2, height - 35) }, thickness: 0.7, color: rgb(0.35, 0.38, 0.42) });
    const size = watermarkSize(cleanName, width, height);
    const watermarkWidth = bold.widthOfTextAtSize(cleanName, size);
    const watermarkTimestampSize = Math.max(10, size * 0.42);
    const timestampWidth = regular.widthOfTextAtSize(timestampLabel, watermarkTimestampSize);
    page.drawText(cleanName, { x: Math.max(8, (width - watermarkWidth) / 2), y: Math.max(height * 0.43, 22), size, font: bold, color: rgb(0.45, 0.48, 0.52), opacity: 0.15, rotate: degrees(45) });
    page.drawText(timestampLabel, { x: Math.max(8, (width - timestampWidth) / 2), y: Math.max(height * 0.37, 12), size: watermarkTimestampSize, font: regular, color: rgb(0.45, 0.48, 0.52), opacity: 0.15, rotate: degrees(45) });
  }

  const result = Buffer.from(await pdf.save());
  const verified = await PDFDocument.load(result, { ignoreEncryption: false });
  if (verified.getPageCount() !== pages.length) throw new Error("Personalized PDF page count does not match the original.");
  return result;
}
