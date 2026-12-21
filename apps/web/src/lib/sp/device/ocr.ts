// Đọc chữ trong ảnh NGAY TRÊN MÁY (spec 060 SC-2): ảnh chỉ đi từ bộ nhớ trình duyệt vào worker, không có request nào
// mang ảnh. Bộ máy và dữ liệu tiếng Việt tự lưu ở /public/ocr, không gọi CDN. Số đo: docs/research/R8-ocr-tren-may.md.
import type { PSM, Worker as OcrWorker } from "tesseract.js";

export type OcrProgress = { phase: "loading" | "reading"; ratio: number };
export type OcrResult = { text: string; confidence: number };
export class OcrError extends Error {}

const ASSETS = "/ocr";
const IDLE_MS = 90_000;
/** Đúng bề ngang ảnh chụp iPhone 3x để không phải co lại: Safari co ảnh làm mất chữ trắng trên nền màu (R8). */
const TARGET_WIDTH = 1242;
const MAX_PIXELS = 4_500_000; // ngưỡng bộ nhớ an toàn cho Safari trên máy 3–4 GB

/** Co giãn + ảnh xám là đủ: đã thử tách nền từng vùng và kết quả kém đi (95,9% so với 99,5%, xem R8). */
async function toCanvas(image: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(image);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => {
      throw new OcrError("Không mở được ảnh này. Bạn thử chụp lại màn hình rồi chọn ảnh mới.");
    });
    const { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h) throw new OcrError("Ảnh trống, không có gì để đọc.");
    const scale = Math.min(TARGET_WIDTH / w, 3, Math.sqrt(MAX_PIXELS / (w * h)));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new OcrError("Máy không đủ bộ nhớ để đọc ảnh. Bạn gõ lại nội dung giúp.");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let p = 0; p < pixels.data.length; p += 4) {
      const gray = 0.299 * pixels.data[p] + 0.587 * pixels.data[p + 1] + 0.114 * pixels.data[p + 2];
      pixels.data[p] = pixels.data[p + 1] = pixels.data[p + 2] = gray;
      pixels.data[p + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

let workerPromise: Promise<OcrWorker> | null = null;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
let report: ((progress: OcrProgress) => void) | null = null;

function getWorker(): Promise<OcrWorker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, OEM } = await import("tesseract.js");
      return createWorker("vie", OEM.LSTM_ONLY, {
        workerPath: `${ASSETS}/worker.min.js`,
        corePath: `${ASSETS}/tesseract-core-simd-lstm.wasm.js`,
        langPath: ASSETS,
        gzip: false,
        cacheMethod: "none", // service worker lo việc giữ lại để dùng khi mất mạng
        workerBlobURL: false,
        logger: ({ status, progress }) => report?.({ phase: status === "recognizing text" ? "reading" : "loading", ratio: progress }),
        errorHandler: () => {}, // lỗi đã đi theo promise
      });
    })();
    workerPromise.catch(() => (workerPromise = null));
  }
  return workerPromise;
}

/** Trả lại bộ nhớ WASM khi không dùng nữa. */
export async function releaseOcr(): Promise<void> {
  const current = workerPromise;
  workerPromise = null;
  await (await current?.catch(() => null))?.terminate();
}

/** Sửa hai lỗi hay gặp làm hỏng liên kết: dấu ":" đọc sai và tên miền bị ngắt dòng trong bong bóng. */
function tidy(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\b(https?)\s?[;:.,]?\s?\/\//gi, (_, scheme: string) => `${scheme.toLowerCase()}://`)
    .replace(/(https?:\/\/\S*[-./])\n(?=[\p{L}\d])/giu, "$1");
}

export async function readImage(image: Blob, onProgress: (progress: OcrProgress) => void = () => {}): Promise<OcrResult> {
  if (image.size > 25_000_000) throw new OcrError("Ảnh lớn quá 25 MB. Bạn chụp màn hình rồi chọn ảnh đó.");
  clearTimeout(idleTimer);
  report = onProgress;
  onProgress({ phase: "loading", ratio: 0 });
  try {
    const canvas = await toCanvas(image);
    const worker = await getWorker().catch(() => {
      throw new OcrError("Chưa tải được bộ đọc chữ. Bạn kiểm tra mạng rồi thử lại, hoặc gõ lại nội dung.");
    });
    await worker.setParameters({ tessedit_pageseg_mode: "4" as PSM }); // một cột, cỡ chữ thay đổi: hợp màn hình tin nhắn
    const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
    canvas.width = canvas.height = 0; // Safari giữ bộ nhớ canvas rất lâu nếu không thu về 0
    const lines = (data.blocks ?? [])
      .flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines))
      .filter((line) => line.confidence >= 35 && /[\p{L}\d]{2}/u.test(line.text));
    return {
      text: tidy(lines.map((line) => line.text.trim()).join("\n")),
      confidence: lines.length ? lines.reduce((sum, line) => sum + line.confidence, 0) / lines.length : 0,
    };
  } finally {
    report = null;
    idleTimer = setTimeout(releaseOcr, IDLE_MS);
  }
}
