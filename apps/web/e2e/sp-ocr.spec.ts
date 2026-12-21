// Đo chất lượng đọc chữ trong ảnh bằng ĐÚNG module của sản phẩm (src/lib/sp/device/ocr.ts) trên trình duyệt thật.
// Ảnh dựng từ HTML mô phỏng màn hình tin nhắn rồi chụp, nên biết trước chữ đúng. Số, tên, liên kết đều hư cấu.
// Không cần máy chủ web. Số đo ghi ở docs/research/R8-ocr-tren-may.md.
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { chromium, expect, test } from "@playwright/test";
import ts from "typescript";

type Sample = { name: string; html: string; truth: string[]; jpeg?: { width: number; quality: number } };

const bubble = (text: string, css: string) =>
  `<div style="max-width:300px;padding:10px 13px;border-radius:14px;margin:8px 12px;white-space:pre-line;${css}">${text}</div>`;
const screen = (body: string, css: string, title = "Tuyển dụng online") =>
  `<body style="margin:0;width:414px;height:896px;overflow:hidden;font:17px/1.4 'Segoe UI',Arial;${css}">
   <div style="display:flex;justify-content:space-between;padding:12px 22px;font-weight:600;font-size:15px"><span>9:41</span><span>4G 82%</span></div>
   <div style="padding:10px 16px;font-size:18px;font-weight:600;border-bottom:1px solid #8884">‹ ${title}</div>${body}</body>`;

const JOB = "Chào chị, bên em đang tuyển cộng tác viên chốt đơn tại nhà, lương 300.000đ đến 500.000đ một ngày.\nChị chỉ cần đặt cọc 200.000đ để nhận nhiệm vụ đầu tiên, làm xong hoàn lại cả gốc lẫn hoa hồng.";
const BANK = "Tài khoản của quý khách đã bị tạm khóa do đăng nhập trên thiết bị lạ. Vui lòng xác thực tại https://vcb-digibank.xacthuc247.top trước 24h để tránh mất tiền.";
const POLICE = "Tôi là cán bộ công an phường. Anh có liên quan đến vụ án rửa tiền, yêu cầu chuyển toàn bộ số tiền vào tài khoản 1903567890123 để kiểm tra. Tuyệt đối không nói với ai.";
const CHILD = "Mẹ ơi điện thoại con hỏng, đây là số mới của con. Mẹ chuyển giúp con 15 triệu đóng viện phí gấp nhé, số 0900000001.";
const ASCII = "VIETTEL: Thue bao cua quy khach se bi khoa 2 chieu trong 2 gio toi do chua chuan hoa thong tin. Bam phim 1 hoac truy cap http://chuanhoa-thuebao.vip de cap nhat.";
const ELECTRIC = "Thông báo: Hóa đơn tiền điện tháng 12 của gia đình chưa được thanh toán. Nếu không nộp trước 17 giờ hôm nay, điện lực sẽ ngừng cấp điện. Liên hệ 0900000002.";
const INVEST = "Nhóm đầu tư chứng khoán quốc tế cam kết lợi nhuận 30% mỗi tháng, bảo toàn vốn. Nhắn tin ngay để được chuyên gia kéo lệnh miễn phí!";
const PRIZE = "Chúc mừng bạn đã trúng thưởng xe máy SH trị giá 100 triệu đồng. Để nhận thưởng, bạn vui lòng nộp trước 2.000.000đ phí hồ sơ.";

const SAMPLES: Sample[] = [
  { name: "Zalo nền sáng", truth: [JOB], html: screen(bubble(JOB, "background:#fff;color:#081c36"), "background:#e2e9f1;color:#081c36") },
  { name: "Zalo nền tối", truth: [JOB, INVEST], html: screen(bubble(JOB, "background:#22262b;color:#dfe2e7") + bubble(INVEST, "background:#22262b;color:#dfe2e7"), "background:#0f1316;color:#dfe2e7") },
  { name: "SMS iPhone sáng", truth: [BANK], html: screen(bubble(BANK, "background:#e9e9eb;color:#000"), "background:#fff;color:#000", "VCB-Digibank") },
  { name: "SMS iPhone tối", truth: [POLICE], html: screen(bubble(POLICE, "background:#262629;color:#fff"), "background:#000;color:#fff", "Công an phường") },
  {
    name: "Messenger hai màu bong bóng",
    truth: [CHILD, "Con đang ở bệnh viện nào vậy? Để mẹ gọi cho con."],
    html: screen(
      bubble(CHILD, "background:#e4e6eb;color:#050505") + bubble("Con đang ở bệnh viện nào vậy? Để mẹ gọi cho con.", "background:#0084ff;color:#fff;margin-left:100px"),
      "background:#fff;color:#050505", "Con trai"),
  },
  { name: "SMS không dấu", truth: [ASCII], html: screen(bubble(ASCII, "background:#e9e9eb;color:#000"), "background:#fff;color:#000", "Thông báo") },
  {
    name: "Ảnh nén lại 720 px (gửi qua Zalo)", jpeg: { width: 720, quality: 45 }, truth: [ELECTRIC],
    html: screen(bubble(ELECTRIC, "background:#fff;color:#081c36"), "background:#e2e9f1;color:#081c36", "Điện lực"),
  },
  {
    name: "Bài đăng chữ trắng nền màu", truth: [INVEST],
    html: screen(`<div style="margin-top:40px;padding:70px 28px;background:linear-gradient(135deg,#7b2ff7,#f107a3);color:#fff;font:700 25px/1.35 'Segoe UI';text-align:center">${INVEST}</div>`, "background:#fff;color:#111", "Bài viết"),
  },
  {
    name: "Chữ nhỏ 13 px xám nhạt", truth: [PRIZE],
    html: screen(`<p style="font-size:13px;color:#767676;margin:16px">${PRIZE}</p>`, "background:#fff;color:#333", "Email"),
  },
  {
    name: "Chụp lại màn hình bằng máy khác (nghiêng, mờ, loang sáng)", jpeg: { width: 1080, quality: 60 }, truth: [BANK],
    html: `<body style="margin:0;background:#4a4038"><div style="transform:rotate(1.6deg) scale(.94);filter:blur(.45px)">${screen(bubble(BANK, "background:#e9e9eb;color:#000"), "background:#fff;color:#000", "VCB-Digibank").replace(/<\/?body/g, (t) => t.replace("body", "div"))}</div><div style="position:fixed;inset:0;background:linear-gradient(120deg,#0007,#0000 55%,#0004)"></div></body>`,
  },
];

const squash = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim();
const plain = (s: string) => s.normalize("NFD").replace(/\p{Mn}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

/** Số lỗi ký tự ít nhất khi khớp `truth` với MỘT đoạn bất kỳ của `output` (chữ thừa ở tiêu đề, giờ không tính lỗi). */
function editsWithin(truth: string, output: string): number {
  let previous = new Array<number>(output.length + 1).fill(0);
  for (let i = 1; i <= truth.length; i++) {
    const row = [i];
    for (let j = 1; j <= output.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (truth[i - 1] === output[j - 1] ? 0 : 1));
    }
    previous = row;
  }
  return Math.min(...previous);
}
function accuracy(truth: string[], output: string, normalize: (s: string) => string): number {
  const total = truth.reduce((n, t) => n + squash(t).length, 0);
  const edits = truth.reduce((n, t) => n + editsWithin(normalize(squash(t)), normalize(squash(output))), 0);
  return 1 - edits / total;
}

const web = path.join(__dirname, "..");
const tesseractDist = path.dirname(require.resolve("tesseract.js/dist/tesseract.esm.min.js"));
let server: Server;
let origin: string;

test.beforeAll(async () => {
  const ocrModule = ts.transpileModule(readFileSync(path.join(web, "src/lib/sp/device/ocr.ts"), "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  const shim = `import t from "/t.mjs"; export const createWorker = t.createWorker, OEM = t.OEM;`;
  const index = `<script type="importmap">{"imports":{"tesseract.js":"/shim.mjs"}}</script><script type="module">window.ocr = await import("/ocr.mjs")</script>`;
  server = createServer((req, res) => {
    const url = req.url ?? "/";
    const send = (type: string, body: string | Buffer) => res.writeHead(200, { "Content-Type": type }).end(body);
    if (url === "/") return send("text/html", index);
    if (url === "/ocr.mjs") return send("text/javascript", ocrModule);
    if (url === "/shim.mjs") return send("text/javascript", shim);
    if (url === "/t.mjs") return send("text/javascript", readFileSync(path.join(tesseractDist, "tesseract.esm.min.js")));
    if (url === "/ocr/vie.traineddata" && process.env.SP_OCR_MODEL) {
      const data = readFileSync(process.env.SP_OCR_MODEL);
      return send("application/octet-stream", process.env.SP_OCR_MODEL.endsWith(".gz") ? gunzipSync(data) : data);
    }
    if (url.startsWith("/ocr/")) return send(url.endsWith(".js") ? "text/javascript" : "application/octet-stream", readFileSync(path.join(web, "public", url)));
    res.writeHead(404).end();
  }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});
test.afterAll(() => server.close());

async function renderSamples(): Promise<string[]> {
  const browser = await chromium.launch(); // luôn dựng ảnh bằng Chromium để hai trình duyệt đọc cùng một bộ ảnh
  const page = await browser.newPage({ viewport: { width: 414, height: 896 }, deviceScaleFactor: 3 });
  const images: string[] = [];
  for (const sample of SAMPLES) {
    await page.setContent(sample.html);
    const png = (await page.screenshot()).toString("base64");
    images.push(
      sample.jpeg
        ? await page.evaluate(async ([data, width, quality]) => {
            const img = new Image();
            img.src = `data:image/png;base64,${data}`;
            await img.decode();
            const canvas = document.createElement("canvas");
            canvas.width = width as number;
            canvas.height = Math.round((img.naturalHeight * (width as number)) / img.naturalWidth);
            canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
            return canvas.toDataURL("image/jpeg", (quality as number) / 100);
          }, [png, sample.jpeg.width, sample.jpeg.quality] as const)
        : `data:image/png;base64,${png}`,
    );
  }
  await browser.close();
  return images;
}

test("đọc chữ trong ảnh chụp tin nhắn", async ({ page }, info) => {
  test.setTimeout(300_000);
  const images = await renderSamples();
  await page.goto(origin);
  await page.waitForFunction(() => "ocr" in window);
  const rows = [];
  for (const [i, sample] of SAMPLES.entries()) {
    const { text, ms } = await page.evaluate(async (image) => {
      const blob = await (await fetch(image)).blob();
      const started = performance.now();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await (window as any).ocr.readImage(blob);
      return { ...result, ms: performance.now() - started };
    }, images[i]);
    rows.push({
      ảnh: sample.name,
      "đúng có dấu %": +(100 * accuracy(sample.truth, text, (s) => s)).toFixed(1),
      "đúng bỏ dấu %": +(100 * accuracy(sample.truth, text, plain)).toFixed(1),
      ms: Math.round(ms),
    });
    if (process.env.SP_OCR_TEXT) console.log(`--- ${sample.name}\n${text}`);
  }
  console.log(info.project.name);
  console.table(rows);
  const mean = rows.reduce((n, r) => n + r["đúng có dấu %"], 0) / rows.length;
  console.log(`trung bình ${mean.toFixed(1)}%`);
  expect(mean).toBeGreaterThan(97);
  expect(Math.min(...rows.map((r) => r["đúng có dấu %"]))).toBeGreaterThan(90);
});
