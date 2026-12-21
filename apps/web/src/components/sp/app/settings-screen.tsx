"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { errorText, sp, type Me } from "@/lib/sp/api";
import { clearStore } from "@/lib/sp/device/store";
import { Icon, type IconName } from "../icons";
import { Sheet, useToast } from "../overlay";
import { useInstall } from "../pwa";
import { Button, Checkbox, Field, PasswordField } from "../ui";
import { useSession } from "./session";
import { SignInPrompt } from "./sign-in-prompt";

export function SettingsScreen() {
  const { me, status, largeText, setLargeText } = useSession();
  const { platform, installed } = useInstall();
  const ios = platform === "ios";
  return (
    <div className="grid gap-9">
      <h1 className="font-serif text-sp-h2">Cài đặt</h1>

      <Group id="de-nhin" title="Dễ nhìn hơn">
        {me ? (
          <MeSwitch label="Chữ lớn" hint="Phóng to mọi chữ và nút trong SafePause." on={me.large_text} change={(large_text) => ({ large_text })} />
        ) : (
          // Chưa biết là khách hay đã đăng nhập thì khoan cho bấm: lựa chọn của tài khoản sẽ đè mất cú chạm này.
          <Checkbox label="Chữ lớn" hint="Phóng to mọi chữ và nút trong SafePause." disabled={status === "loading"} checked={largeText} onChange={(event) => setLargeText(event.target.checked)} />
        )}
      </Group>

      <Group id="dung-nhanh" title={ios ? "Phím tắt trên iPhone" : "Dùng nhanh hơn"}>
        <ul className="divide-y divide-sp-line border-y border-sp-line">
          {ios ? (
            <>
              <Row href="/cai-dat#go-lung-may" icon="device" title="Gõ lưng máy để hỏi" text="Đang xem tin lạ, gõ hai lần vào lưng iPhone là có kết quả." />
              <Row href="/cai-dat#khoang-dung" icon="pause" title="Câu hỏi khi mở app ngân hàng" text="iPhone hỏi một câu trước khi bạn chuyển tiền, không cần mạng." />
              {!installed && <Row href="/cai-dat#man-hinh-chinh" icon="download" title="Đưa ra Màn hình chính" text="Mở như ứng dụng và nhận được thông báo." />}
            </>
          ) : (
            <Row href="/cai-dat" icon="download" title={installed ? "Cách dùng trên điện thoại" : "Cài lên điện thoại"} text="Có mặt trong bảng chia sẻ, mở được Khoảng dừng khi mất mạng." />
          )}
          <Row href="/app/dien-tap" icon="flag" title="Diễn tập" text="Nói chuyện thử với kẻ gian giả, xem mình dừng lại ở đâu." />
        </ul>
        {ios && <p className="text-sp-sm text-sp-mute">Hai phím tắt không cần tài khoản. Phím tắt mở trong Safari, là bộ nhớ riêng với app ở Màn hình chính.</p>}
      </Group>

      {me ? (
        <Account me={me} />
      ) : (
        status !== "loading" && <SignInPrompt title="Chưa đăng nhập">Kiểm tin, Khoảng dừng và Giờ vàng dùng được ngay. Tài khoản chỉ cần khi bạn muốn lưu lịch sử hoặc lập vòng tin cậy.</SignInPrompt>
      )}

      <p className="text-sp-sm">
        <Link className="sp-link" href="/quyen-rieng-tu">
          SafePause giữ gì và không giữ gì
        </Link>
      </p>
    </div>
  );
}

function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-4">
      <h2 id={id} className="font-serif text-sp-h3">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ href, icon, title, text }: { href: string; icon: IconName; title: string; text: string }) {
  return (
    <li>
      <Link href={href} className="grid min-h-16 grid-cols-[auto_1fr_auto] items-center gap-4 rounded-sp py-3 hover:bg-sp-sand">
        <Icon name={icon} size={26} />
        <span>
          <span className="block font-semibold">{title}</span>
          <span className="block text-sp-sm text-sp-mute">{text}</span>
        </span>
        <Icon name="chevron-right" className="text-sp-mute" />
      </Link>
    </li>
  );
}

/** Một lựa chọn lưu trên máy chủ: đổi ngay trên màn, hỏng thì trả lại như cũ và nói lý do. */
function MeSwitch({ label, hint, on, change, confirmOff }: { label: string; hint: string; on: boolean; change: (on: boolean) => object; confirmOff?: string }) {
  const { setMe } = useSession();
  const [pending, setPending] = useState<boolean | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Checkbox
      label={label}
      hint={hint}
      error={problem}
      checked={pending ?? on}
      disabled={pending !== null}
      onChange={async (event) => {
        const next = event.target.checked;
        if (!next && confirmOff && !confirm(confirmOff)) return;
        setPending(next);
        setProblem(null);
        try {
          setMe(await sp.patch<Me>("/me", change(next)));
        } catch (error) {
          setProblem(errorText(error));
        } finally {
          setPending(null);
        }
      }}
    />
  );
}

function Account({ me }: { me: Me }) {
  const { setMe } = useSession();
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState<"name" | "export" | "logout" | "delete" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function run(what: NonNullable<typeof busy>, work: () => Promise<void>) {
    setBusy(what);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      setProblem(errorText(error));
    } finally {
      setBusy(null);
    }
  }
  const leave = (wipe: boolean) => {
    if (wipe) clearStore(); // đăng xuất thì giữ số gọi nhanh: trang Khoảng dừng vẫn cần nó
    setMe(null);
    router.push("/app");
  };

  return (
    <>
      <Group id="dong-y" title="Bạn cho phép những gì">
        <div className="grid gap-5">
          <MeSwitch
            label="Cho trợ lý AI đọc tin"
            hint="Tin đã che số được gửi cho Claude của Anthropic đọc. Tắt thì SafePause chỉ dùng luật và dữ liệu lừa đảo."
            on={me.consents.ai_processing}
            change={(ai_processing) => ({ consents: { ai_processing } })}
          />
          <MeSwitch label="Lưu lịch sử kiểm" hint="Giữ chữ đã che và kết luận để bạn xem lại. Tắt thì xóa luôn những lượt đã lưu." confirmOff="Tắt lịch sử sẽ xóa luôn những lượt kiểm đã lưu, không lấy lại được. Bạn vẫn muốn tắt?" on={me.save_history} change={(history) => ({ save_history: history, consents: { history } })} />
          <MeSwitch label="Gửi thông báo" hint="Báo khi người thân nhờ xem giúp hoặc trả lời. Bật trên từng máy ở mục Người thân." on={me.consents.push} change={(push) => ({ consents: { push } })} />
        </div>
      </Group>

      <Group id="tai-khoan" title="Tài khoản">
        <form
          className="flex max-w-md flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const display_name = String(new FormData(event.currentTarget).get("display_name")).trim();
            if (display_name) void run("name", async () => (setMe(await sp.patch<Me>("/me", { display_name })), toast("Đã đổi tên.")));
          }}
        >
          <div className="min-w-48 flex-1">
            <Field label="Tên người thân nhìn thấy" name="display_name" required maxLength={40} defaultValue={me.display_name} autoComplete="name" />
          </div>
          <Button type="submit" variant="line" busy={busy === "name"} busyText="Đang lưu">
            Lưu
          </Button>
        </form>
        <p className="text-sp-mute [overflow-wrap:anywhere]">{me.email}</p>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="line"
            icon="download"
            busy={busy === "export"}
            busyText="Đang gom dữ liệu"
            onClick={() =>
              run("export", async () => {
                const url = URL.createObjectURL(new Blob([JSON.stringify(await sp.get("/me/export"), null, 2)], { type: "application/json" }));
                Object.assign(document.createElement("a"), { href: url, download: "safepause-du-lieu-cua-toi.json" }).click();
                setTimeout(() => URL.revokeObjectURL(url), 10_000);
              })
            }
          >
            Tải dữ liệu của tôi
          </Button>
          <Button variant="line" icon="logout" busy={busy === "logout"} busyText="Đang thoát" onClick={() => run("logout", async () => (await sp.post("/auth/logout"), leave(false)))}>
            Đăng xuất
          </Button>
        </div>
        {problem && !deleting && (
          <p role="alert" className="font-semibold text-sp-danger-text">
            {problem}
          </p>
        )}
        <Button variant="quiet" icon="trash" className="-ml-3 w-fit text-sp-danger-text" onClick={() => setDeleting(true)}>
          Xóa tài khoản
        </Button>
        <Sheet
          open={deleting}
          onClose={() => {
            setDeleting(false);
            setProblem(null);
          }}
          title="Xóa tài khoản và mọi dữ liệu?"
        >
          <p>Lịch sử kiểm, vòng tin cậy và lời nhờ sẽ bị xóa, không lấy lại được. Nên tải dữ liệu về trước.</p>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const password = String(new FormData(event.currentTarget).get("password"));
              void run("delete", async () => {
                await sp.del("/me", { password });
                leave(true);
              });
            }}
          >
            <PasswordField label="Mật khẩu hiện tại" name="password" autoComplete="current-password" required error={problem} />
            <Button type="submit" variant="danger" busy={busy === "delete"} busyText="Đang xóa">
              Xóa vĩnh viễn
            </Button>
          </form>
        </Sheet>
      </Group>
    </>
  );
}
