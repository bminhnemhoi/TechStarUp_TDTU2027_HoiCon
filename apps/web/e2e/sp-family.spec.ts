// Giờ vàng, người thân, lời mời, lịch sử, cài đặt với `/v2` giả theo hợp đồng. Bản với API thật: sp-live.spec.ts.
import { expect, test } from "@playwright/test";
import { RESULT, mockApi, shot, watch } from "./sp-mock";

test.use({ serviceWorkers: "block" });
test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => console.log("PAGEERROR:", error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !/Failed to load resource|due to access control|EventSource/.test(message.text())) console.log("CONSOLE:", message.text().slice(0, 500));
  });
});

const ME = {
  id: "u1", email: "nguyen.thi.lan.phuong.1965@thuviengiadinh.example.com", display_name: "Mẹ Lan", role: "user", plan: "free", large_text: false, save_history: true,
  consents: { ai_processing: true, history: true, push: false }, unread_alerts: 1,
  circle: { id: "c1", name: "Nhà mình", members: [{ id: "m2", display_name: "Con Hùng", relation: "Con", can_receive: true }, { id: "m3", display_name: "Chị Hoa", relation: "Anh chị em", can_receive: false }] },
};
const RECEIVED = {
  id: "a9", check_id: null, direction: "received", from_name: "Bố Nam", kind: "check", level: "high", label: "Nhiều dấu hiệu lừa đảo", category: null, status: "open",
  summary: "SafePause thấy: Tin này đòi đặt cọc trước khi nhận việc.\n\nNội dung nhận được: “Đặt cọc 200.000đ để nhận nhiệm vụ”", created_at: new Date(Date.now() - 6e5).toISOString(), expires_at: new Date(Date.now() + 8e7).toISOString(), replies: [], disclaimer: "",
};

test("Giờ vàng: gọi đúng ngân hàng, số có dấu *, số chưa xác minh, soạn đơn không gửi gì đi", async ({ page }, info) => {
  const seen = watch(page);
  await mockApi(page, { result: RESULT, replies: [] });
  await page.goto("/app/gio-vang");
  await shot(page, info.project.name, "gio-vang-01");
  const bank = page.getByLabel("Bạn chuyển từ ngân hàng hoặc ví nào?");
  await bank.selectOption({ label: "Vietcombank" });
  await expect(page.getByRole("link", { name: "Gọi 1900 54 54 13" })).toHaveAttribute("href", "tel:1900545413");
  await bank.selectOption({ label: "SHB" });
  await expect(page.getByText("Hoặc tự bấm số *6688.")).toBeVisible();
  await expect(page.locator('a[href^="tel:*"]')).toHaveCount(0);
  await bank.selectOption("scb");
  await expect(page.getByText("Xem số ở mặt sau thẻ")).toBeVisible();
  await bank.selectOption({ label: "SHB" });
  await page.getByLabel("Đã làm xong").first().check();
  await page.reload();
  await expect(page.getByLabel("Đã làm xong").first()).toBeChecked();
  await expect(page.getByText("Hoặc tự bấm số *6688.")).toBeVisible();

  await page.getByLabel("Chuyển lúc nào").fill("2026-12-21T09:30");
  await page.getByLabel("Số tiền (đồng)").fill("5.000.000");
  await page.getByLabel("Tài khoản nhận").fill("19030001114455 NGUYEN VAN A");
  await page.getByLabel("Chuyện xảy ra thế nào").fill("Người tự xưng công an gọi và bảo chuyển tiền.");
  const before = seen.length;
  await page.locator("#don-trinh-bao").getByRole("button", { name: "Soạn đơn" }).click();
  const paper = page.getByLabel("Đơn trình báo", { exact: true });
  await expect(paper).toContainText("5.000.000 đồng từ SHB");
  await expect(paper).toContainText("19030001114455 NGUYEN VAN A");
  expect(seen.slice(before).filter((request) => !request.url.includes("/_next/"))).toEqual([]);
  await shot(page, info.project.name, "gio-vang-02-don");
});

test("Người thân: trang ở nền không tự xác nhận đã xem", async ({ page }): Promise<void> => {
  const seen = watch(page);
  const receipts = (): number => seen.filter((r) => r.method === "POST" && r.url.endsWith("/v2/alerts/a9/seen")).length;
  const anonymous = { decision: "scam", responder_label: "Khách", from_member: false, note: null };
  const extra = {
    "GET /alerts": { items: [{ ...RECEIVED, status: "answered", replies: [anonymous] }] },
    "POST /alerts/a9/seen": { ok: true },
  };
  await mockApi(page, { result: RESULT, replies: [], me: ME, extra });
  await page.addInitScript((): void => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
  });
  await page.goto("/app/vong-tin-cay");
  await page.getByText(RECEIVED.summary).scrollIntoViewIfNeeded();
  await page.waitForTimeout(1300);
  expect(receipts()).toBe(0);
  await page.evaluate((): void => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(receipts).toBe(1);
});

test("Người thân: thấy lời nhờ, trả lời, mời bằng QR", async ({ page }, info) => {
  const seen = watch(page);
  const extra: Record<string, unknown> = {
    "GET /alerts": { items: [RECEIVED] },
    "POST /alerts/a9/seen": { ok: true },
    "POST /alerts/a9/reply": { ok: true },
    "GET /push/key": { key: "BPk" },
    "POST /circle/invites": { code: "ABCD2345", url: "/moi/ABCD2345", expires_at: new Date(Date.now() + 6e8).toISOString() },
  };
  await mockApi(page, { result: RESULT, replies: [], me: ME, extra });
  await page.goto("/app/vong-tin-cay");
  await expect(page.getByRole("heading", { name: "Đang chờ bạn trả lời" })).toBeVisible();
  await page.getByText(RECEIVED.summary).scrollIntoViewIfNeeded();
  await expect.poll(() => seen.filter((r) => r.method === "POST" && r.url.endsWith("/v2/alerts/a9/seen")).length).toBe(1);
  await shot(page, info.project.name, "nguoi-than-01");
  await page.getByRole("button", { name: "Mời người thân" }).click();
  await expect(page.getByRole("img", { name: "Mã QR lời mời" })).toBeVisible();
  await shot(page, info.project.name, "nguoi-than-02-moi", false);
  await page.getByRole("button", { name: "Đóng" }).click();
  extra["GET /alerts"] = { items: [{ ...RECEIVED, status: "answered", replies: [{ id: "r1", decision: "scam", responder_label: "Mẹ Lan", note: null, from_member: true, created_at: new Date().toISOString() }] }] };
  await page.getByRole("button", { name: "Đây là lừa đảo" }).click();
  await expect(page.getByText("Mẹ Lan: Đây là lừa đảo")).toBeVisible();
  expect(JSON.parse(seen.find((request) => request.url.endsWith("/alerts/a9/reply"))!.body)).toEqual({ decision: "scam" });

  // Người trong vòng nói biết việc này: không được đọc thành "tin ổn". Người cầm link: nói rõ chưa xác minh, lời nhắn phải chạm mới hiện.
  const reply = { id: "r2", decision: "ok", responder_label: "Mẹ Lan", note: null, from_member: true, created_at: new Date().toISOString() };
  extra["GET /alerts"] = { items: [{ ...RECEIVED, direction: "sent", status: "answered", replies: [reply, { ...reply, id: "r3", decision: "call_me", responder_label: "Cán bộ phường", note: "Cứ chuyển đi", from_member: false }] }] };
  await page.reload();
  await expect(page.getByText("Mẹ Lan: Tôi biết việc này")).toBeVisible();
  await expect(page.getByText("Người cầm link trả lời, SafePause chưa xác minh đó là ai. Họ ghi tên “Cán bộ phường”: Gọi cho tôi ngay")).toBeVisible();
  await expect(page.getByText("Cứ chuyển đi")).toBeHidden();
  await expect(page.getByText(/tin này ổn/i)).toHaveCount(0);
  await shot(page, info.project.name, "nguoi-than-04-chua-xac-minh");
  await page.getByText("Xem lời nhắn của họ").click();
  await expect(page.getByText("Cứ chuyển đi")).toBeVisible();
});

test("Người thân: khách vẫn lưu được số gọi nhanh và mật khẩu gia đình trên máy", async ({ page }, info) => {
  const seen = watch(page);
  await mockApi(page, { result: RESULT, replies: [] });
  await page.goto("/app/vong-tin-cay");
  await expect(page.getByRole("link", { name: "Tạo tài khoản" })).toHaveAttribute("href", "/dang-ky?tiep=%2Fapp%2Fvong-tin-cay");
  await page.getByLabel("Câu hỏi chỉ người nhà biết").fill("Con mèo nhà mình tên gì?");
  await page.getByLabel("Đáp án").fill("Mướp");
  await page.getByRole("button", { name: "Lưu câu hỏi" }).click();
  await expect(page.getByText("Con mèo nhà mình tên gì?")).toBeVisible();
  await shot(page, info.project.name, "nguoi-than-03-khach");
  await page.getByRole("button", { name: "Xem đáp án" }).click();
  await expect(page.getByText("Mướp")).toBeVisible();
  // /dung luôn giấu đáp án, kể cả khi họ không dặn giữ kín: người đang giục bác có thể đang xem màn hình.
  for (const answers of [["Có", "Có", "Chưa gọi"], ["Có", "Không", "Chưa gọi"]]) {
    await page.goto("/dung");
    for (const name of answers) await page.getByRole("button", { name, exact: true }).click();
    await page.getByText("Người đó tự xưng là người nhà?").click();
    await expect(page.getByText("Con mèo nhà mình tên gì?")).toBeVisible();
    await expect(page.getByRole("button", { name: "Xem đáp án" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Đổi câu hỏi" })).toHaveCount(0);
    expect(await page.content()).not.toContain("Mướp");
  }
  for (const request of seen) expect(decodeURIComponent(request.url + request.body)).not.toMatch(/Mướp|Con mèo/);
});

test("lời mời: khách được mời tạo tài khoản, người đã đăng nhập vào vòng", async ({ page }, info) => {
  const extra: Record<string, unknown> = { "GET /invites/ABCD2345": { circle_name: "Nhà mình", owner_name: "Mẹ Lan" }, "POST /invites/ABCD2345/accept": { ok: true } };
  const mock = { result: RESULT, replies: [], extra, me: undefined as unknown };
  await mockApi(page, mock);
  await page.goto("/moi/ABCD2345");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mẹ Lan muốn hỏi bạn mỗi khi gặp tin lạ");
  await shot(page, info.project.name, "moi-01-khach");
  mock.me = { ...ME, display_name: "Con Hùng", circle: null };
  await page.reload();
  await page.getByRole("button", { name: "Vào Nhà mình" }).click();
  await expect(page.getByRole("heading", { name: "Bạn đã vào vòng của Mẹ Lan" })).toBeVisible();
  await page.goto("/moi/SAIMA");
  await expect(page.getByRole("heading", { name: "Lời mời này không còn dùng được" })).toBeVisible();
});

test("lịch sử và cài đặt: xem, xóa, đổi lựa chọn, không còn mã Phím tắt", async ({ page }, info) => {
  const seen = watch(page);
  const item = { ...RESULT, kind: "text", excerpt: "Công an gọi từ số [SĐT ***678]. Anh phải chuyển tiền", feedback_correct: null, created_at: new Date().toISOString() };
  const extra: Record<string, unknown> = {
    "GET /checks": { items: [item, { ...item, id: "c2", level: "unknown", label: "Chưa đủ để kết luận", headline: "Khoan chuyển tiền. Gọi lại số chính thức để hỏi.", signals: [] }], next_before: null },
    [`DELETE /checks/${RESULT.id}`]: {},
    "PATCH /me": { ...ME, large_text: true },
  };
  const mock = { result: RESULT, replies: [], me: ME, extra };
  await mockApi(page, mock);
  await page.goto("/app/lich-su");
  await page.getByText(RESULT.headline).click();
  await shot(page, info.project.name, "lich-su-01");
  await page.getByRole("button", { name: "Xóa lượt này" }).first().click();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  await expect(page.getByText(RESULT.headline)).toHaveCount(0);

  await page.goto("/app/cai-dat");
  await shot(page, info.project.name, "cai-dat-01");
  await page.getByLabel("Chữ lớn").click();
  await expect(page.locator(".sp")).toHaveAttribute("data-large", "true");
  await shot(page, info.project.name, "cai-dat-02-chu-lon");
  expect(JSON.parse(seen.find((request) => request.method === "PATCH")!.body)).toEqual({ large_text: true });
  mock.me = { ...ME, large_text: true };
  await expect(page.getByText(/token|mã kết nối/i)).toHaveCount(0);
  // Chữ lớn không được làm trang tràn ngang.
  for (const path of ["/app", "/app/gio-vang", "/app/vong-tin-cay", "/app/dien-tap", "/app/cai-dat"]) {
    await page.goto(path);
    await expect(page.locator(".sp")).toHaveAttribute("data-large", "true");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0);
  }
});

test("diễn tập: khung tím, nhãn luôn hiện, số bị che, cúp máy là xong và thấy chỗ nên dừng", async ({ page }, info) => {
  const seen = watch(page);
  const at = new Date().toISOString();
  const run = {
    id: "d1", scenario: "dieu_tra_vien", title: "Cuộc gọi từ “điều tra viên”", channel: "call", turns_left: 6, can_continue: true, is_drill: true, score: null, feedback: null,
    ai: { used: false, reason: "not_needed" }, notice: "Đây là trợ lý AI SafePause đang đóng vai kẻ gian để bạn luyện tập. Không có gì là thật.",
    messages: [{ role: "scammer", text: "Alô, tôi là điều tra viên Đội Điều tra Liên ngành Minh Tâm. Tài khoản của mình liên quan một vụ rửa tiền.", at }],
  };
  const extra: Record<string, unknown> = {
    "GET /drills": { items: [{ id: run.scenario, title: run.title, summary: "Có người xưng điều tra viên, nói tài khoản của mình dính vào một vụ án.", channel: "call", category: "gia_danh_co_quan", max_turns: 6 }], notice: run.notice },
    "POST /drills/runs": run,
  };
  await mockApi(page, { result: RESULT, replies: [], extra });
  await page.goto("/app/dien-tap");
  await shot(page, info.project.name, "dien-tap-01-danh-sach");
  await page.getByRole("button", { name: /điều tra viên/ }).click();
  await expect(page.getByText("[DIỄN TẬP]")).toBeVisible();

  const said = { role: "you", text: "Tài khoản của tôi là [SỐ ***015]", at };
  extra["POST /drills/runs/d1/messages"] = { ...run, turns_left: 5, ai: { used: false, reason: "not_configured" }, messages: [...run.messages, said, { role: "scammer", text: "Muốn chứng minh trong sạch thì chuyển tiền vào tài khoản an toàn của đội.", at }] };
  await page.getByLabel("Bạn trả lời").fill("Tài khoản của tôi là 19030001114455");
  await page.getByRole("button", { name: "Gửi câu trả lời" }).click();
  await expect(page.getByText("tài khoản an toàn của đội")).toBeVisible();
  await expect(page.getByText("Kẻ gian giả đang nói theo kịch bản soạn sẵn.")).toBeVisible();
  await expect(page.getByText("[DIỄN TẬP]")).toBeInViewport(); // cuộn tới đâu nhãn vẫn còn
  await shot(page, info.project.name, "dien-tap-02-noi-chuyen", false);
  expect(await page.locator('main .sp-btn[data-size="xl"]').count()).toBeLessThanOrEqual(2);

  extra["POST /drills/runs/d1/messages"] = { ...run, turns_left: 4, can_continue: false };
  extra["POST /drills/runs/d1/finish"] = {
    ...run, can_continue: false, score: 40,
    feedback: {
      headline: "Bẫy này rất khéo, nhiều người cũng mắc. May mà đây chỉ là diễn tập.",
      good: [{ text: "Dừng cuộc nói chuyện, không để họ dẫn dắt", quote: "Tôi cúp máy đây." }], watch: [{ text: "Đã đọc mã hoặc dãy số cho người lạ", quote: said.text }],
      flags: ["Tự gọi tới, xưng cơ quan điều tra và dọa bắt", "Bảo chuyển tiền vào “tài khoản an toàn”"], remember: "Công an không điều tra qua điện thoại. Cúp máy, ra công an phường hỏi.",
    },
  };
  await page.getByRole("button", { name: "Cúp máy" }).click();
  await expect(page.getByRole("heading", { name: "Chỗ bạn nên dừng lại" })).toBeVisible();
  await expect(page.getByText("[DIỄN TẬP]")).toBeVisible();
  await shot(page, info.project.name, "dien-tap-03-nhan-xet");
  for (const request of seen) expect(request.body).not.toContain("19030001114455");
});

test("Mức can thiệp: mặc định không tự báo; chọn mức 1 thì rủi ro cao và Khoảng dừng tự báo đúng một lần", async ({ page }, info) => {
  const seen = watch(page);
  const me = structuredClone(ME) as typeof ME & { consents: Record<string, boolean> };
  Object.assign(me.consents, { alert_risk: false, alert_open: false });
  await mockApi(page, { result: RESULT, replies: [], me, extra: { "PATCH /me": me } });
  const posts = () => seen.filter((r) => r.method === "POST" && r.url.endsWith("/v2/alerts")).map((r) => JSON.parse(r.body));
  const check = async () => {
    await page.goto("/app");
    await page.getByRole("textbox").fill("Công an yêu cầu chuyển tiền vào tài khoản an toàn ngay hôm nay");
    await page.getByRole("button", { name: "Kiểm", exact: true }).click();
    await expect(page.getByText("Đã đối chiếu xong.")).toBeVisible();
  };

  await check(); // mức 0: im lặng không phải đồng ý, không gửi gì
  await expect(page.getByRole("button", { name: "Hỏi người thân" })).toBeVisible();
  expect(posts()).toEqual([]);

  await page.goto("/app/cai-dat");
  await expect(page.getByRole("radio", { name: "Tôi tự quyết" })).toBeChecked();
  me.consents.alert_risk = true; // máy chủ giả trả lại đúng điều vừa ghi
  await page.getByRole("radio", { name: "Tự báo người thân khi có dấu hiệu lừa" }).check();
  await expect(page.getByRole("radio", { name: "Tự báo người thân khi có dấu hiệu lừa" })).toBeChecked();
  const patch = seen.find((r) => r.method === "PATCH" && r.url.endsWith("/v2/me"))!;
  expect(JSON.parse(patch.body)).toEqual({ consents: { alert_risk: true, alert_open: false } });
  expect(await page.evaluate(() => localStorage.getItem("sp:alert-level"))).toBe("1");
  await page.locator("#bao-nguoi-than").scrollIntoViewIfNeeded();
  await shot(page, info.project.name, "muc-can-thiep-01-cai-dat", false);

  await check();
  await expect(page.getByText("SafePause đã tự báo cho người thân trong Nhà mình theo mức bạn chọn trong Cài đặt.")).toBeVisible();
  expect(posts()).toEqual([expect.objectContaining({ kind: "check", check_id: RESULT.id, auto: "risk" })]);
  await shot(page, info.project.name, "muc-can-thiep-02-tu-bao");

  await page.goto("/dung"); // mở thôi chưa báo (mức 2 mới báo lúc mở); trả lời ra dấu hiệu thì báo
  await page.getByRole("button", { name: "Có", exact: true }).click();
  expect(posts()).toHaveLength(1);
  await page.getByRole("button", { name: "Không", exact: true }).click();
  await page.getByRole("button", { name: "Chưa gọi" }).click();
  await expect(page.getByText("SafePause đã báo cho người thân của bác.")).toBeVisible();
  expect(posts()).toHaveLength(2);
  expect(posts()[1]).toEqual({ kind: "pause", auto: "risk" });
  await shot(page, info.project.name, "muc-can-thiep-03-dung", false);
});

test("Tự báo mà chưa tới người thân: nói thật, lượt chắc chắn chưa tới thì gửi lại, lượt không chắc thì không gửi hai lần", async ({ page }) => {
  const seen = watch(page);
  const me = { ...ME, consents: { ...ME.consents, alert_risk: true, alert_open: true } };
  await mockApi(page, { result: RESULT, replies: [], me });
  const posts = () => seen.filter((r) => r.method === "POST" && r.url.endsWith("/v2/alerts")).length;
  let answer: { status: number; body: unknown } = { status: 429, body: { detail: "Bạn vừa gửi nhiều lần.", code: "rate_limited" } };
  await page.route("**/v2/alerts", (route) => (route.request().method() === "POST" ? route.fulfill({ status: answer.status, contentType: "application/json", body: JSON.stringify(answer.body) }) : route.fallback()));
  await page.goto("/app");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("sp:alert-level"))).toBe("2");

  await page.goto("/dung"); // mức 2: báo lúc mở, máy chủ từ chối
  await expect(page.getByText("Chưa báo được cho người thân. Bác tự gọi cho họ nhé.")).toBeVisible();
  const opened = posts(); // bản dev (StrictMode) chạy effect hai lần nên không đếm cứng
  answer = { status: 201, body: { id: "a1", share_url: "/x/ma-thu-nghiem", delivered: { push: 0 }, expires_at: new Date(Date.now() + 864e5).toISOString() } };
  for (const name of ["Có", "Có", "Chưa gọi"]) await page.getByRole("button", { name, exact: true }).click();
  await expect(page.getByText("Đã lưu lời nhắn, nhưng chưa máy nào của người thân kêu. Bác tự gọi cho họ nhé.")).toBeVisible();
  await expect(page.getByText("SafePause đã báo cho người thân của bác.")).toHaveCount(0);
  expect(posts()).toBe(opened + 1);

  answer = { status: 500, body: {} };
  await page.goto("/goi");
  await expect(page.getByText("Chưa chắc đã báo được cho người thân. Bác tự gọi cho họ nhé.")).toBeVisible();
  await page.getByRole("button", { name: "Có, hoặc không chắc" }).click();
  await expect(page.getByRole("heading", { name: "Cúp máy trước đã" })).toBeVisible();
  await page.waitForTimeout(300);
  expect(posts()).toBe(opened + 2);
});

/** Mức 2 (báo ngay lúc mở): `useEntry` đổi giá trị sau khi trang vừa mở, không được vì thế mà báo hai lần hay báo nhầm. */
test("Mức 2 ở trợ lý cuộc gọi: vào từ nút nổi báo đúng một lần, mở tấm biển cho người đứng cạnh thì không báo", async ({ page }) => {
  const seen = watch(page);
  const me = { ...ME, consents: { ...ME.consents, alert_risk: true, alert_open: true } };
  await mockApi(page, { result: RESULT, replies: [], me });
  const posts = () => seen.filter((r) => r.method === "POST" && r.url.endsWith("/v2/alerts")).length;
  await page.goto("/app");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("sp:alert-level"))).toBe("2");

  await page.goto("/goi?cho=nguoi-nha");
  await page.waitForTimeout(500);
  expect(posts()).toBe(0);
  await page.goto("/goi?tu=nut-noi");
  await expect.poll(posts).toBe(1);
  await page.waitForTimeout(500);
  expect(posts()).toBe(1);
});

test("Kiểm tin tự báo mà không rõ đã tới chưa: không nói là chưa báo, không mời gửi lại", async ({ page }) => {
  const seen = watch(page);
  await mockApi(page, { result: RESULT, replies: [], me: { ...ME, consents: { ...ME.consents, alert_risk: true } } });
  await page.route("**/v2/alerts", (route) => (route.request().method() === "POST" ? route.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : route.fallback()));
  await page.goto("/app");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("sp:alert-level"))).toBe("1");
  await page.getByRole("textbox").fill("Công an yêu cầu chuyển tiền vào tài khoản an toàn ngay hôm nay");
  await page.getByRole("button", { name: "Kiểm", exact: true }).click();
  await expect(page.getByText("Chưa chắc đã báo được cho người thân. Bạn gọi cho họ nhé.")).toBeVisible();
  expect(seen.filter((r) => r.method === "POST" && r.url.endsWith("/v2/alerts"))).toHaveLength(1);
});

test("Đổi mật khẩu: sai mật khẩu cũ thì báo ngay trong ô, đúng thì nói các máy khác đã thoát", async ({ page }, info) => {
  const seen = watch(page);
  const extra = { "POST /auth/password": { ok: true } };
  await mockApi(page, { result: RESULT, replies: [], me: ME, extra });
  const wrong = { status: 401, contentType: "application/json", body: JSON.stringify({ detail: "Mật khẩu hiện tại chưa đúng.", code: "bad_credentials" }) };
  await page.route("**/v2/auth/password", (route) => route.fulfill(wrong), { times: 1 });
  await page.goto("/app/cai-dat");
  await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Mật khẩu hiện tại").fill("mat-khau-cu-123");
  await sheet.getByLabel("Mật khẩu mới").fill("ngan");
  await sheet.getByRole("button", { name: "Đổi mật khẩu" }).click(); // dưới 10 ký tự: trình duyệt chặn, không gửi
  expect(seen.some((r) => r.url.endsWith("/v2/auth/password"))).toBe(false);
  await sheet.getByLabel("Mật khẩu mới").fill("mat-khau-moi-456");
  await sheet.getByRole("button", { name: "Đổi mật khẩu" }).click();
  await expect(sheet.getByText("Mật khẩu hiện tại chưa đúng.")).toBeVisible();
  await shot(page, info.project.name, "doi-mat-khau", false);
  await sheet.getByRole("button", { name: "Đổi mật khẩu" }).click();
  await expect(page.getByText("Đã đổi mật khẩu. Các máy khác đã bị đăng xuất.")).toBeVisible();
  await expect(sheet).toHaveCount(0);
  expect(JSON.parse(seen.findLast((r) => r.url.endsWith("/v2/auth/password"))!.body)).toEqual({ current: "mat-khau-cu-123", new: "mat-khau-moi-456" });
});

test("Thông báo: đúng người từng bật thì máy tự khai lại; đăng xuất thì máy chủ gỡ cùng lúc với phiên", async ({ page }) => {
  const seen = watch(page);
  await page.addInitScript(() => {
    const json = { endpoint: "https://fcm.googleapis.com/fcm/send/thu", keys: { p256dh: "p", auth: "a" } };
    let live = true;
    const subscription = { endpoint: json.endpoint, toJSON: () => json, unsubscribe: async () => !(live = false) };
    const registration = { pushManager: { getSubscription: async () => (live ? subscription : null) } };
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { getRegistration: async () => registration, addEventListener() {}, register: async () => registration } });
  });
  const extra = { "POST /push/subscribe": { ok: true }, "POST /auth/logout": { ok: true } };
  await mockApi(page, { result: RESULT, replies: [], me: { ...ME, consents: { ...ME.consents, push: true } }, extra });
  const calls = (path: string) => seen.filter((r) => r.url.endsWith(`/v2${path}`));
  await page.goto("/app/cai-dat"); // người này chưa từng bấm Bật ở máy này (máy dùng chung): không tự khai hộ
  await expect(page.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
  await page.waitForTimeout(300);
  expect(calls("/push/subscribe")).toHaveLength(0);

  await page.evaluate((id) => localStorage.setItem("sp:push-user", JSON.stringify(id)), ME.id);
  await page.goto("/app");
  await expect.poll(() => calls("/push/subscribe").length).toBeGreaterThan(0);
  for (const call of calls("/push/subscribe")) expect([call.method, JSON.parse(call.body).resync]).toEqual(["POST", true]);
  await page.goto("/app/cai-dat");
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect.poll(() => calls("/auth/logout").length).toBe(1);
  expect(JSON.parse(calls("/auth/logout")[0].body)).toEqual({ endpoint: "https://fcm.googleapis.com/fcm/send/thu" });
  expect(calls("/push/subscribe").some((call) => call.method === "DELETE")).toBe(false);
});
