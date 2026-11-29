import { createCanvas } from "@napi-rs/canvas";

type RenderOptions = { pageNumber: number; companyName: string; tenderReference: string; documentVersion: string; viewedAt: string; scale?: number };

export async function renderTenderPage(pdfBytes: Uint8Array, options: RenderOptions) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const document = await pdfjs.getDocument({ data: pdfBytes, useWorkerFetch: false, isEvalSupported: false } as never).promise;
  const page = await document.getPage(options.pageNumber);
  const scale = Math.min(1.75, Math.max(1, options.scale || 1.35));
  const viewport = page.getViewport({ scale });
  const headerHeight = Math.round(66 * scale);
  const footerHeight = Math.round(30 * scale);
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height) + headerHeight + footerHeight);
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas: canvas as never, canvasContext: context as never, viewport, transform: [1, 0, 0, 1, 0, headerHeight] } as never).promise;

  context.fillStyle = "#102a43";
  context.font = `700 ${Math.max(11, Math.round(9 * scale))}px Arial`;
  context.fillText(`Issued to: ${options.companyName.slice(0, 100)}`, Math.round(18 * scale), Math.round(20 * scale));
  context.font = `600 ${Math.max(9, Math.round(7.5 * scale))}px Arial`;
  context.fillText(`Tender Reference: ${options.tenderReference.slice(0, 70)}`, Math.round(18 * scale), Math.round(38 * scale));
  context.fillText(`Viewed on: ${options.viewedAt}`, Math.round(18 * scale), Math.round(54 * scale));
  context.strokeStyle = "#cbd5e1";
  context.lineWidth = Math.max(1, scale);
  context.beginPath();
  context.moveTo(0, headerHeight - Math.round(8 * scale));
  context.lineTo(canvas.width, headerHeight - Math.round(8 * scale));
  context.stroke();

  context.save();
  context.translate(canvas.width / 2, headerHeight + viewport.height / 2);
  context.rotate(-Math.PI / 4);
  context.globalAlpha = 0.15;
  context.fillStyle = "#64748b";
  context.textAlign = "center";
  context.font = `700 ${Math.max(20, Math.round(28 * scale))}px Arial`;
  context.fillText(options.companyName.toUpperCase().slice(0, 55), 0, 0);
  context.font = `700 ${Math.max(12, Math.round(15 * scale))}px Arial`;
  context.fillText("AUTHORIZED VIEWING ONLY", 0, Math.round(25 * scale));
  context.restore();

  context.fillStyle = "#475569";
  context.font = `600 ${Math.max(8, Math.round(7 * scale))}px Arial`;
  context.textAlign = "center";
  context.fillText(`Atlas Consultant · Version ${options.documentVersion} · Page ${options.pageNumber} of ${document.numPages}`, canvas.width / 2, canvas.height - Math.round(10 * scale));
  return { png: canvas.toBuffer("image/png"), pageCount: document.numPages, width: canvas.width, height: canvas.height };
}

export async function getTenderPageCount(pdfBytes: Uint8Array) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const document = await pdfjs.getDocument({ data: pdfBytes, useWorkerFetch: false, isEvalSupported: false } as never).promise;
  return document.numPages;
}
