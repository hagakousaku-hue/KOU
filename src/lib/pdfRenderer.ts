import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { DIGITAL_BOOK_LIMITS } from '../types/blog';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface RenderedPdfPage {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

export interface RenderedPdfResult {
  pageCount: number;
  pages: RenderedPdfPage[];
  autoCoverBlob: File;
}

function encodeCanvasUnderLimit(
  sourceCanvas: HTMLCanvasElement,
  maxBytesLength: number,
): { dataUrl: string; width: number; height: number } {
  const attempts: Array<{ scale: number; mime: 'image/webp' | 'image/jpeg'; quality: number }> = [
    { scale: 1.0, mime: 'image/webp', quality: 0.84 },
    { scale: 1.0, mime: 'image/jpeg', quality: 0.82 },
    { scale: 0.85, mime: 'image/webp', quality: 0.74 },
    { scale: 0.85, mime: 'image/jpeg', quality: 0.72 },
    { scale: 0.7, mime: 'image/webp', quality: 0.66 },
    { scale: 0.7, mime: 'image/jpeg', quality: 0.62 },
    { scale: 0.55, mime: 'image/jpeg', quality: 0.56 },
    { scale: 0.45, mime: 'image/jpeg', quality: 0.5 },
    { scale: 0.36, mime: 'image/jpeg', quality: 0.46 },
  ];

  for (const attempt of attempts) {
    const targetW = Math.max(1, Math.round(sourceCanvas.width * attempt.scale));
    const targetH = Math.max(1, Math.round(sourceCanvas.height * attempt.scale));
    const workCanvas = document.createElement('canvas');
    workCanvas.width = targetW;
    workCanvas.height = targetH;
    const ctx = workCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('画像の変換コンテキストを作成できませんでした。');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);

    const candidate = workCanvas.toDataURL(attempt.mime, attempt.quality);
    if (
      candidate.length <= maxBytesLength &&
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(candidate)
    ) {
      return { dataUrl: candidate, width: targetW, height: targetH };
    }
  }

  throw new Error('一部のページ画像サイズが大きすぎるため圧縮できませんでした。');
}

function buildAutoCoverFileFromFirstPage(
  pageCanvas: HTMLCanvasElement,
  titleSeed: string,
): Promise<File> {
  const coverW = 1280;
  const coverH = 720;
  const canvas = document.createElement('canvas');
  canvas.width = coverW;
  canvas.height = coverH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('表紙サムネイルの生成に失敗しました。');
  }

  // Archival paper backdrop matching the editorial storefront palette
  const grad = ctx.createLinearGradient(0, 0, coverW, coverH);
  grad.addColorStop(0, '#F5F3EE');
  grad.addColorStop(1, '#E8E4DC');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, coverW, coverH);

  // Subtle horizontal grain lines for paper depth
  ctx.strokeStyle = 'rgba(22, 22, 20, 0.03)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, coverW - 1, coverH - 1);

  const aspect = pageCanvas.width / Math.max(1, pageCanvas.height);

  // Landscape PDFs fill cleanly; portrait PDFs render centered with a subtle book drop shadow
  if (aspect >= 1.55) {
    const scale = Math.max(coverW / pageCanvas.width, coverH / pageCanvas.height);
    const drawW = pageCanvas.width * scale;
    const drawH = pageCanvas.height * scale;
    const dx = (coverW - drawW) / 2;
    const dy = (coverH - drawH) / 2;
    ctx.drawImage(pageCanvas, dx, dy, drawW, drawH);
  } else {
    const padY = 48;
    const padX = 72;
    const availW = coverW - padX * 2;
    const availH = coverH - padY * 2;
    const scale = Math.min(availW / pageCanvas.width, availH / pageCanvas.height);
    const drawW = Math.round(pageCanvas.width * scale);
    const drawH = Math.round(pageCanvas.height * scale);
    const dx = Math.round((coverW - drawW) / 2);
    const dy = Math.round((coverH - drawH) / 2);

    ctx.save();
    ctx.shadowColor = 'rgba(22, 22, 20, 0.18)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(dx, dy, drawW, drawH);
    ctx.restore();

    ctx.drawImage(pageCanvas, dx, dy, drawW, drawH);

    // Delicate book spine crease + edge hairline
    ctx.strokeStyle = 'rgba(22, 22, 20, 0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(dx + 0.5, dy + 0.5, drawW - 1, drawH - 1);
  }

  return new Promise<File>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('表紙サムネイル画像の生成に失敗しました。'));
          return;
        }
        const safeName = titleSeed
          .replace(/\.[^.]+$/, '')
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 40);
        resolve(
          new File([blob], `${safeName || 'book'}_cover.jpg`, {
            type: 'image/jpeg',
          }),
        );
      },
      'image/jpeg',
      0.86,
    );
  });
}

export async function renderPdfFileToPages(
  file: File,
  onProgress?: (current: number, total: number, phaseLabel: string) => void,
): Promise<RenderedPdfResult> {
  if (
    file.type !== 'application/pdf' &&
    !file.name.toLowerCase().endsWith('.pdf')
  ) {
    throw new Error('PDFファイル（.pdf）を選択してください。');
  }

  if (file.size > 60 * 1024 * 1024) {
    throw new Error('PDFファイルは60MB以下にしてください。');
  }

  onProgress?.(0, 1, 'PDFを解析しています...');

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: arrayBuffer,
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
  });
  let pdfDoc: Awaited<typeof loadingTask.promise>;
  try {
    pdfDoc = await loadingTask.promise;
  } catch (err) {
    const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
    if (name === 'PasswordException') {
      throw new Error('パスワード保護されたPDFはアップロードできません。解除してから選択してください。');
    }
    throw new Error('PDFを読み込めませんでした。ファイルが破損していないかご確認ください。');
  }

  const pageCount = pdfDoc.numPages;
  if (pageCount < 1) {
    throw new Error('このPDFにはページが含まれていません。');
  }
  if (pageCount > DIGITAL_BOOK_LIMITS.pageCountMax) {
    throw new Error(
      `現在1冊あたり最大${DIGITAL_BOOK_LIMITS.pageCountMax}ページまでアップロードできます（選択されたPDF: ${pageCount}ページ）。`,
    );
  }

  const pages: RenderedPdfPage[] = [];
  let autoCoverBlob: File | null = null;

  try {
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      onProgress?.(
        pageNumber,
        pageCount,
        `ページ ${pageNumber} / ${pageCount} を変換中...`,
      );

      const page = await pdfDoc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const longestSide = Math.max(baseViewport.width, baseViewport.height, 1);
      const targetMaxDim = 1280;
      const scale = Math.min(2.2, targetMaxDim / longestSide);
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.min(4096, Math.round(viewport.width)));
      canvas.height = Math.max(1, Math.min(4096, Math.round(viewport.height)));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error(`ページ ${pageNumber} の描画に失敗しました。`);
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvas,
        viewport,
      }).promise;

      if (pageNumber === 1) {
        autoCoverBlob = await buildAutoCoverFileFromFirstPage(canvas, file.name);
      }

      const encoded = encodeCanvasUnderLimit(
        canvas,
        DIGITAL_BOOK_LIMITS.pageDataUrlMax,
      );

      pages.push({
        pageNumber,
        dataUrl: encoded.dataUrl,
        width: encoded.width,
        height: encoded.height,
      });

      page.cleanup();
    }
  } finally {
    await loadingTask.destroy().catch(() => {});
  }

  if (!autoCoverBlob) {
    throw new Error('表紙サムネイルの生成に失敗しました。');
  }

  return {
    pageCount,
    pages,
    autoCoverBlob,
  };
}
