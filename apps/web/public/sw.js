// Service worker SafePause (spec 060, 061), viết tay. Ba việc: mở các trang trong PAGES khi mất mạng; nhận thông báo đẩy; nhận nội dung
// chia sẻ từ app khác trên Android. KHÔNG bao giờ giữ lại phản hồi /v1, /v2 (dữ liệu người dùng) và không gửi gì đi đâu.
const SHELL = "sp-shell-1"; // trang + tài nguyên của trang, đổi số khi đổi cách lưu
const EXTRA = "sp-extra-1"; // tài nguyên nạp khi cần: bộ đọc ảnh, jsQR…
const INBOX = "sp-inbox"; // nội dung vừa được chia sẻ, trang đọc xong là xóa
const FIRST = ["/dung", "/goi", "/goi-video"]; // trang khẩn cấp: đọc từ kho trước, không chờ mạng
// Bảy mục khớp `id` trong data/safepause/procedures.vn.json (sp-device.spec.ts canh hai nơi không lệch nhau).
const TOPICS = ["vneid", "bhxh", "thue", "dien_luc", "ngan_hang", "dich_vu_cong", "buu_chinh"];
const PAGES = [...FIRST, "/app", "/app/gio-vang", "/demo", "/app/thu-tuc", ...TOPICS.map((id) => `/app/thu-tuc/${id}`)];
const EXTRA_MAX = 80;

self.addEventListener("install", (event) => {
  // Chỉ chờ các trang khẩn cấp: mạng yếu thì chế độ mất mạng vẫn bật sớm. Phần còn lại tải sau, xem components/sp/pwa.tsx.
  event.waitUntil(refreshShell(FIRST));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("sp-") && ![SHELL, EXTRA, INBOX].includes(name)) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  // Bản mới chỉ thay khi trang vừa mở (chưa ai làm dở việc gì), xem components/sp/pwa.tsx.
  if (event.data === "activate") self.skipWaiting();
  if (event.data === "activate" || event.data === "refresh") event.waitUntil(refreshShell(PAGES).catch(() => {}));
});

const assetsIn = (text) => [...new Set(text.match(/\/_next\/static\/[^"'\\)\s?]+/g) ?? [])];

/** Làm mới từng trang, trang nào lỗi thì giữ bản cũ của chính nó: một trang hỏng không được kéo /dung hỏng theo. */
async function refreshShell(pages) {
  const cache = await caches.open(SHELL);
  const keep = new Set(PAGES);
  for (const page of pages) {
    const assets = await refreshPage(cache, page).catch(() => storedAssets(cache, page));
    for (const asset of assets) keep.add(asset);
  }
  // Thiếu một trang khẩn cấp (trang mất mạng hứa mở được /dung và /goi) thì coi như cài hỏng, để trình duyệt thử lại ở lần ghé sau.
  for (const page of ["/dung", "/goi"]) if (!(await cache.match(page))) throw new Error("shell");
  if (pages !== PAGES) return; // mới làm một phần: chưa biết đủ tài nguyên của các trang kia nên không dọn
  for (const request of await cache.keys()) {
    if (!keep.has(new URL(request.url).pathname)) await cache.delete(request);
  }
}

/** Tải trang và mọi tài nguyên nó cần TRƯỚC, rồi mới thay trang cũ: đứt mạng giữa chừng vẫn còn bản cũ nguyên vẹn. */
async function refreshPage(cache, page) {
  const response = await fetch(page, { cache: "no-cache", credentials: "omit", signal: AbortSignal.timeout(20000) });
  if (!response.ok || response.redirected) throw new Error("page");
  // Đọc hết thân trang ngay, trong hạn 20 giây. Hạn đó vẫn chạy lúc tải tài nguyên bên dưới; nếu còn giữ luồng thân trang
  // thì hết hạn giữa chừng sẽ làm hỏng nó trước khi cất. Cất bản sao đã đọc xong, giữ nguyên mã trạng thái và tiêu đề.
  const body = await response.blob();
  const assets = await allAssets(await body.text(), async (asset) => {
    const stored = await cache.match(asset);
    if (stored && isImmutable(stored)) return stored;
    const fresh = await fetch(asset);
    if (!fresh.ok) throw new Error("asset");
    await cache.put(asset, fresh.clone());
    return fresh;
  });
  await cache.put(page, new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers }));
  return assets;
}

async function storedAssets(cache, page) {
  const old = await cache.match(page);
  return old ? allAssets(await old.text(), (asset) => cache.match(asset)) : [];
}

/** Mọi tài nguyên một trang cần, kể cả phông chữ được gọi từ trong CSS. `load` lấy một tài nguyên, từ mạng hoặc từ kho. */
async function allAssets(html, load) {
  const queue = assetsIn(html);
  for (const asset of queue) {
    const stored = await load(asset);
    if (!stored || !asset.endsWith(".css")) continue;
    for (const inner of (await stored.text()).matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
      if (inner[1].startsWith("data:")) continue;
      const path = new URL(inner[1], new URL(asset, self.location.origin)).pathname;
      if (!queue.includes(path)) queue.push(path);
    }
  }
  return queue;
}

// Bản phát hành: tài nguyên có mã băm trong tên, máy chủ ghi "immutable". Bản dev thì không ⇒ luôn hỏi mạng trước.
const isImmutable = (response) => (response.headers.get("Cache-Control") ?? "").includes("immutable");
const isStaticPage = (response) => (response.headers.get("Cache-Control") ?? "").includes("s-maxage");

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.method === "POST" && url.pathname === "/app/nhan") return event.respondWith(receiveShare(request));
  if (request.method !== "GET" || /^\/v[12]\//.test(url.pathname)) return;
  if (request.mode === "navigate") return event.respondWith(openPage(event, url.pathname));
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/ocr/")) return event.respondWith(asset(event, url.pathname));
});

async function openPage(event, pathname) {
  // Khóa lưu là đường dẫn trần: phần sau "#" và "?" có thể chứa chữ của người dùng, không được lưu.
  const cached = PAGES.includes(pathname) ? await caches.match(pathname, { cacheName: SHELL }) : undefined;
  if (FIRST.includes(pathname) && cached && isStaticPage(cached)) return cached; // phải hiện ngay cả khi mạng chập chờn
  try {
    const fresh = await withTimeout(fetch(event.request), cached ? 4000 : 30000);
    return cached && fresh.status >= 500 ? cached : fresh; // máy chủ web đang hỏng: bản trong kho vẫn chạy được
  } catch {
    return cached ?? offlinePage();
  }
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

async function asset(event, pathname) {
  const cached = await caches.match(pathname);
  // Bộ đọc ảnh (/ocr/) không có mã băm trong tên: có bản đã lưu là dùng luôn, KHÔNG hỏi lại mạng. Đổi phiên bản tesseract.js
  // thì đổi tên kho EXTRA để máy tải lại.
  if (cached && (isImmutable(cached) || pathname.startsWith("/ocr/"))) return cached;
  try {
    const response = await fetch(event.request);
    if (response.ok) event.waitUntil(storeExtra(pathname, response.clone()));
    return response;
  } catch (error) {
    if (cached) return cached;
    throw error;
  }
}

async function storeExtra(pathname, response) {
  const cache = await caches.open(EXTRA);
  await cache.put(pathname, response);
  const keys = await cache.keys();
  for (const old of keys.slice(0, Math.max(0, keys.length - EXTRA_MAX))) await cache.delete(old);
}

function offlinePage() {
  const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Đang mất mạng</title>
<style>body{margin:0;min-height:100vh;display:grid;align-content:center;gap:1rem;padding:2rem;background:#FBF8F3;color:#14273F;font:1.25rem/1.6 system-ui,sans-serif}h1{font-size:1.9rem;line-height:1.25;margin:0}p{margin:0}a{display:grid;place-items:center;min-height:4rem;border-radius:.75rem;background:#14273F;color:#FBF8F3;font-weight:700;text-decoration:none}a+a{background:none;color:#14273F;border:2px solid}</style>
<h1>Đang mất mạng</h1><p>Trang này cần mạng. Các việc dưới đây thì không.</p><a href="/dung">Khoan chuyển tiền đã</a><a href="/goi">Đang nghe máy lạ</a><a href="/app">Kiểm một tin nhắn</a></html>`;
  return new Response(html, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

// --- Nhận chia sẻ (Android, manifest share_target) ---------------------------------------------------------------------
// Nội dung dừng lại ở đây: cất trong máy rồi mở /app để đọc, che số và kiểm. Không chuyển tiếp lên máy chủ.
async function receiveShare(request) {
  const form = await request.formData();
  const text = ["title", "text", "url"].map((name) => form.get(name)).filter((value) => typeof value === "string" && value).join("\n");
  const image = form.get("image");
  const cache = await caches.open(INBOX);
  await cache.put("/nhan/chu", new Response(text));
  if (image instanceof File && image.type.startsWith("image/")) await cache.put("/nhan/anh", new Response(image, { headers: { "Content-Type": image.type } }));
  return Response.redirect("/app?nhan=1", 303);
}

// --- Thông báo đẩy ------------------------------------------------------------------------------------------------------
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    // vẫn phải hiện thông báo: iOS thu quyền của trang nhận đẩy mà im lặng
  }
  const path = typeof data.url === "string" && data.url.startsWith("/") && !data.url.startsWith("//") ? data.url : "/app/vong-tin-cay";
  event.waitUntil(
    self.registration.showNotification(data.title || "SafePause", {
      body: data.body || "Có người trong nhà đang cần bạn xem giúp.",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: data.tag || undefined,
      lang: "vi",
      data: { path },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.path ?? "/app";
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: "window" });
      for (const client of open) {
        if (new URL(client.url).pathname.startsWith("/app")) {
          await client.focus();
          return client.navigate(path).catch(() => self.clients.openWindow(path));
        }
      }
      return self.clients.openWindow(path);
    })(),
  );
});
