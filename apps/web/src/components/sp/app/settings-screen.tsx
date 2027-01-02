"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import { levelOf, type AlertLevel } from "@/lib/sp/alerts";
import { errorText, sp, type Me } from "@/lib/sp/api";
import { signOut } from "@/lib/sp/device/push";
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

// Mức can thiệp (spec 062). Mỗi mức là hai dòng trong sổ đồng ý: alert_risk, alert_open. Mặc định 0: im lặng không phải đồng ý.
const LEVELS: { level: AlertLevel; title: string; text: string }[] = [
  { level: 0, title: "Tôi tự quyết", text: "SafePause chỉ nhắc bạn. Muốn hỏi người thân thì bạn tự bấm nút." },
  {
    level: 1,
    title: "Tự báo người thân khi có dấu hiệu lừa",
    text: "Khi kết quả là rủi ro cao, hoặc bạn trả lời “Có” ở Khoảng dừng hay Trợ lý cuộc gọi, SafePause tự gửi lời nhắn đã che số cho vòng tin cậy.",
  },
  { level: 2, title: "Báo ngay khi tôi bấm nút dừng", text: "Như mức trên, và báo thêm mỗi lần bạn mở Khoảng dừng hay Trợ lý cuộc gọi, kể cả khi chưa trả lời gì." },
];

function AlertLevelChoice({ me }: { me: Me }) {
  const { setMe } = useSession();
  const name = useId();
  const [pending, setPending] = useState<AlertLevel | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const current = pending ?? levelOf(me.consents);
  const receivers = me.circle?.members.filter((member) => member.can_receive).length ?? 0;

  async function choose(level: AlertLevel) {
    setPending(level);
    setProblem(null);
    try {
      setMe(await sp.patch<Me>("/me", { consents: { alert_risk: level >= 1, alert_open: level >= 2 } }));
    } catch (error) {
      setProblem(errorText(error));
    } finally {
      setPending(null);
    }
  }

  return (
    <fieldset className="grid gap-5" disabled={pending !== null}>
      <legend className="sr-only">Khi có dấu hiệu lừa đảo, SafePause làm gì</legend>
      {LEVELS.map(({ level, title, text }) => (
        <div key={level} className="sp-check">
          <input type="radio" id={`${name}-${level}`} name={name} checked={current === level} onChange={() => void choose(level)} aria-describedby={`${name}-${level}-h`} />
          <label htmlFor={`${name}-${level}`}>{title}</label>
          <p className="sp-hint" id={`${name}-${level}-h`}>
            {text}
          </p>
        </div>
      ))}
      {problem && (
        <p className="sp-error" role="alert">
          <Icon name="alert" size={18} />
          {problem}
        </p>
      )}
      <p className="text-sp-sm text-sp-mute">
        Người thân chỉ thấy lời nhắn đã che số, không thấy lịch sử hay tin khác của bạn. Đổi lúc nào cũng được, mỗi lần đổi được ghi vào sổ đồng ý.
      </p>
      {current > 0 && receivers === 0 && (
        <p className="rounded-sp bg-sp-sand p-4 text-sp-base">
          Vòng tin cậy chưa có ai, nên chưa ai nhận được.{" "}
          <Link className="sp-link" href="/app/vong-tin-cay">
            Mời người thân
          </Link>
        </p>
      )}
    </fieldset>
  );
}

function Account({ me }: { me: Me }) {
  const { setMe } = useSession();
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState<"name" | "password" | "export" | "logout" | "delete" | null>(null);
  const [sheet, setSheet] = useState<"password" | "delete" | null>(null);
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
  const closeSheet = () => {
    setSheet(null);
    setProblem(null);
  };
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
          <MeSwitch label="Gửi thông báo" hint="Báo khi người thân cần bạn hoặc trả lời bạn, và khi điện thoại đã ghép ngừng bảo vệ. Bật trên từng máy ở mục Người thân." on={me.consents.push} change={(push) => ({ consents: { push } })} />
        </div>
      </Group>

      <Group id="bao-nguoi-than" title="Khi có dấu hiệu lừa đảo">
        <AlertLevelChoice me={me} />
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
          <Button variant="line" icon="lock" onClick={() => setSheet("password")}>
            Đổi mật khẩu
          </Button>
          <Button variant="line" icon="logout" busy={busy === "logout"} busyText="Đang thoát" onClick={() => run("logout", async () => (await signOut(), leave(false)))}>
            Đăng xuất
          </Button>
        </div>
        {problem && !sheet && (
          <p role="alert" className="font-semibold text-sp-danger-text">
            {problem}
          </p>
        )}
        <Button variant="quiet" icon="trash" className="-ml-3 w-fit text-sp-danger-text" onClick={() => setSheet("delete")}>
          Xóa tài khoản
        </Button>
        <Sheet open={sheet === "password"} onClose={closeSheet} title="Đổi mật khẩu">
          <p>Mọi máy khác đang đăng nhập bằng tài khoản này sẽ bị đăng xuất. Mất điện thoại thì làm việc này ngay.</p>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void run("password", async () => {
                await sp.post("/auth/password", { current: form.get("current"), new: form.get("new") });
                closeSheet();
                toast("Đã đổi mật khẩu. Các máy khác đã bị đăng xuất.");
              });
            }}
          >
            <PasswordField label="Mật khẩu hiện tại" name="current" autoComplete="current-password" required maxLength={200} error={problem} />
            <PasswordField label="Mật khẩu mới" hint="Ít nhất 10 ký tự. Một câu ngắn dễ nhớ là tốt nhất." name="new" autoComplete="new-password" required minLength={10} maxLength={200} />
            <Button type="submit" busy={busy === "password"} busyText="Đang đổi">
              Đổi mật khẩu
            </Button>
          </form>
        </Sheet>
        <Sheet open={sheet === "delete"} onClose={closeSheet} title="Xóa tài khoản và mọi dữ liệu?">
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
