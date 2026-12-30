export interface PdfConversionResult {
  dataUrl: string;
  file: File;
  totalPages: number;
  renderedPages: number;
}

/**
 * Converts up to the first 2 pages of a PDF utility bill into a single
 * vertical JPEG image in the browser (0 server cost).
 */
export async function convertPdfToImage(
  pdfFile: File,
  maxPages = 2
): Promise<PdfConversionResult> {
  // Dynamic import avoids Next.js SSR/build issues with browser-only APIs
  const pdfjsLib = await import("pdfjs-dist");

  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

  const arrayBuffer = await pdfFile.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const totalPages = pdf.numPages;
  const renderedPages = Math.min(totalPages, maxPages);
  const targetWidth = 1200;

  const pageCanvases: HTMLCanvasElement[] = [];
  let totalHeight = 0;
  let maxWidth = 0;

  for (let pageNum = 1; pageNum <= renderedPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const unscaledViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(2.0, targetWidth / unscaledViewport.width);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not initialize canvas for PDF rendering.");

    // White background so transparent PDFs don't render black in JPEG
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    } as Parameters<typeof page.render>[0]).promise;

    pageCanvases.push(canvas);
    totalHeight += canvas.height;
    if (canvas.width > maxWidth) maxWidth = canvas.width;
  }

  // Stitch pages vertically into one image for Nemotron-3.5-Super-VL
  const combinedCanvas = document.createElement("canvas");
  combinedCanvas.width = maxWidth;
  combinedCanvas.height = totalHeight;

  const combinedCtx = combinedCanvas.getContext("2d");
  if (!combinedCtx) throw new Error("Could not combine PDF pages.");

  combinedCtx.fillStyle = "#ffffff";
  combinedCtx.fillRect(0, 0, combinedCanvas.width, combinedCanvas.height);

  let yOffset = 0;
  for (const pageCanvas of pageCanvases) {
    combinedCtx.drawImage(pageCanvas, 0, yOffset);
    yOffset += pageCanvas.height;
  }

  const dataUrl = combinedCanvas.toDataURL("image/jpeg", 0.85);

  // Turn the JPEG back into a File so it plugs straight into your existing upload flow
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const baseName = pdfFile.name.replace(/\.pdf$/i, "");
  const imageFile = new File([blob], `${baseName}.jpg`, {
    type: "image/jpeg",
  });

  return {
    dataUrl,
    file: imageFile,
    totalPages,
    renderedPages,
  };
}