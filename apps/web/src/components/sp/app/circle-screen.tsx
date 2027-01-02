"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { observeAlertView } from "@/lib/sp/alert-view";
import { errorText, sp, type Me, type Member } from "@/lib/sp/api";
import type { Alert, AlertReply } from "@/lib/sp/app-types";
import { maskText } from "@/lib/sp/device/mask";
import { dropPush, syncPush } from "@/lib/sp/device/push";
import { writeStore } from "@/lib/sp/device/store";
import { Icon } from "../icons";
import { Sheet, useToast } from "../overlay";
import { useInstall } from "../pwa";
import { QrCode } from "../qr-code";
import { Button, ButtonLink, EmptyState, ErrorState, Skeleton, TextArea, VerdictBadge } from "../ui";
import { DECISION, ReplyNote, replier } from "./ask-family";
import { CallFamily, FamilyPassword } from "./family";
import { PairPhone } from "./pair-phone";
import { useLiveEvent, useSession } from "./session";
import { SignInPrompt } from "./sign-in-prompt";

export const when = (iso: string) => new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "numeric" });

export function CircleScreen() {
  const { status, me } = useSession();
  return (
    <div className="grid gap-10">
      <h1 className="font-serif text-sp-h2">Người thân</h1>
      {status === "loading" && <Skeleton lines={5} />}
      {me && <Inbox />}
      {me && <People me={me} />}
      {status === "guest" && (
        <SignInPrompt title="Lập vòng tin cậy để cả nhà nhận được báo ngay">
          Chưa có tài khoản, bạn vẫn hỏi được người thân bằng link gửi qua Zalo. Có tài khoản thì lời nhờ tới thẳng điện thoại của họ.
        </SignInPrompt>
      )}
      {me && <PushSetup />}
      <section aria-labelledby="so-goi-nhanh" className="grid gap-4 border-t border-sp-line pt-7">
        <h2 id="so-goi-nhanh" className="font-serif text-sp-h3">
          Số gọi nhanh
        </h2>
        <p>Trang Khoảng dừng dùng số này. Chỉ một lần bấm là gọi, kể cả khi mất mạng.</p>
        <div className="max-w-md">
          <CallFamily variant="primary" />
        </div>
      </section>
      <section aria-labelledby="mat-khau-gia-dinh" className="grid gap-4 border-t border-sp-line pt-7">
        <h2 id="mat-khau-gia-dinh" className="font-serif text-sp-h3">
          Mật khẩu gia đình
        </h2>
        <div className="max-w-md">
          <FamilyPassword>
            <p>Giọng nói và khuôn mặt có thể bị làm giả. Cả nhà thống nhất một câu hỏi mà người ngoài không trả lời được.</p>
          </FamilyPassword>
        </div>
      </section>
    </div>
  );
}

// ---- Lời nhờ ----
function Inbox() {
  const { refresh } = useSession();
  const [items, setItems] = useState<Alert[] | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const load = useCallback(() => {
    setFailure(null);
    sp.get<{ items: Alert[] }>("/alerts").then(({ items }) => setItems(items), setFailure);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu từ máy chủ
  useEffect(load, [load]);
  useLiveEvent("alert", load);
  useLiveEvent("reply", load);

  if (failure) return <ErrorState error={failure} onRetry={load} />;
  if (!items) return <Skeleton lines={4} />;
  const waiting = items.filter((item) =>
    item.direction === "received" && item.status !== "expired" && !item.replies.some((reply) => reply.from_member),
  );
  const rest = items.filter((item) => !waiting.includes(item));
  return (
    <section aria-labelledby="loi-nho" className="grid gap-5">
      <h2 id="loi-nho" className={waiting.length ? "font-serif text-sp-h3" : "sr-only"}>
        {waiting.length ? "Đang chờ bạn trả lời" : "Lời nhờ xem giúp"}
      </h2>
      {waiting.map((alert) => (
        <WaitingAlert
          key={alert.id}
          alert={alert}
          onReplied={() => {
            load();
            void refresh();
          }}
        />
      ))}
      {!items.length && <EmptyState title="Chưa có lời nhờ nào">Khi bạn hoặc người trong vòng bấm “Hỏi người thân”, tin nhờ xem và câu trả lời nằm ở đây.</EmptyState>}
      {rest.length > 0 && (
        <details open={!waiting.length}>
          <summary className="flex min-h-12 items-center gap-2 font-semibold">
            <Icon name="chevron-down" className="sp-caret flex-none" />
            Đã qua ({rest.length})
          </summary>
          <ul className="divide-y divide-sp-line border-y border-sp-line">
            {rest.map((alert) => (
              <li key={alert.id} className="grid gap-2 py-4">
                <p className="text-sp-sm text-sp-mute">
                  {alert.direction === "sent" ? "Bạn nhờ" : `${alert.from_name} nhờ`}, {when(alert.created_at)}
                  {alert.status === "expired" && ", đã hết hạn"}
                  {alert.is_drill && ", diễn tập"}
                </p>
                <VerdictBadge level={alert.level} label={alert.label} />
                <p className="line-clamp-3 whitespace-pre-line">{alert.summary}</p>
                {alert.replies.map((reply) => (
                  <div key={reply.id} className="flex gap-2">
                    <Icon name="message" size={20} className="mt-1 flex-none text-sp-stop" />
                    <div>
                      <p>
                        <strong className="font-semibold">{replier(reply)}</strong>: {DECISION[reply.decision].title}
                      </p>
                      <ReplyNote reply={reply} />
                    </div>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function WaitingAlert({ alert, onReplied }: { alert: Alert; onReplied: () => void }) {
  const [busy, setBusy] = useState<AlertReply["decision"] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const summary = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const element = summary.current;
    if (element) return observeAlertView(element, () => sp.post<void>(`/alerts/${alert.id}/seen`));
  }, [alert.id]);

  async function reply(decision: AlertReply["decision"]) {
    setBusy(decision);
    setProblem(null);
    try {
      await sp.post(`/alerts/${alert.id}/reply`, { decision, ...(note.trim() ? { note: maskText(note.trim()) } : {}) });
      onReplied();
    } catch (error) {
      setProblem(errorText(error));
      setBusy(null);
    }
  }
  return (
    <article className="grid gap-4 rounded-sp-lg border-2 border-sp-ink p-5 text-sp-lead">
      <p>
        <strong className="text-sp-h4">{alert.from_name}</strong>, {when(alert.created_at)}
      </p>
      <VerdictBadge level={alert.level} label={alert.label} size="lg" />
      <p ref={summary} className="whitespace-pre-line">{alert.summary}</p>
      <TextArea label="Nhắn thêm (không bắt buộc)" rows={2} maxLength={300} className="min-h-16!" value={note} onChange={(event) => setNote(event.target.value)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Button variant="danger" size="lg" icon="stop" busy={busy === "scam"} busyText="Đang gửi" disabled={busy !== null} onClick={() => reply("scam")}>
          {DECISION.scam.title}
        </Button>
        <Button size="lg" icon="phone" busy={busy === "call_me"} busyText="Đang gửi" disabled={busy !== null} onClick={() => reply("call_me")}>
          {DECISION.call_me.title}
        </Button>
      </div>
      <Button variant="quiet" className="w-fit -ml-3" busy={busy === "ok"} busyText="Đang gửi" disabled={busy !== null} onClick={() => reply("ok")}>
        {DECISION.ok.title}
      </Button>
      {problem && (
        <p role="alert" className="font-semibold text-sp-danger-text">
          {problem}
        </p>
      )}
    </article>
  );
}

// ---- Thành viên, lời mời ----
function People({ me }: { me: Me }) {
  const { refresh } = useSession();
  const toast = useToast();
  const [invite, setInvite] = useState<{ url: string; expires_at: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<Member | null>(null);
  const [pairing, setPairing] = useState(false);
  const others = (me.circle?.members ?? []).filter((member) => member.relation !== "owner" && member.id !== me.id);

  async function create() {
    setBusy(true);
    setProblem(null);
    try {
      const made = await sp.post<{ url: string; expires_at: string }>("/circle/invites");
      setInvite({ ...made, url: new URL(made.url, location.origin).href });
      void refresh();
    } catch (error) {
      setProblem(errorText(error));
    } finally {
      setBusy(false);
    }
  }
  async function remove(member: Member) {
    try {
      await sp.del(`/circle/members/${member.id}`);
      toast(`Đã gỡ ${member.display_name}.`);
      setLeaving(null);
      void refresh();
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  return (
    <section aria-labelledby="vong-tin-cay" className="grid gap-4">
      <h2 id="vong-tin-cay" className="font-serif text-sp-h3">
        {me.circle?.name ?? "Vòng tin cậy"}
      </h2>
      {others.length ? (
        <ul className="divide-y divide-sp-line border-y border-sp-line">
          {others.map((member) => (
            <li key={member.id} className="flex min-h-16 items-center justify-between gap-3 py-2">
              <p>
                <strong className="font-semibold">{member.display_name}</strong>
                {member.relation && !member.is_phone && <span className="text-sp-mute">, {member.relation}</span>}
                {member.is_phone ? (
                  <span className="block text-sp-sm text-sp-mute">Điện thoại đã ghép</span>
                ) : (
                  !member.can_receive && <span className="block text-sp-sm text-sp-mute">Đang tắt nhận lời nhờ</span>
                )}
              </p>
              <Button variant="quiet" size="sm" onClick={() => setLeaving(member)}>
                Gỡ
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p>Chưa có ai. Mời người bạn tin nhất, người sẽ nghe máy khi bạn cần.</p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button icon="plus" busy={busy} busyText="Đang tạo lời mời" onClick={create}>
          Mời người thân
        </Button>
        <Button variant="line" icon="phone" onClick={() => setPairing(true)}>
          Ghép điện thoại ba mẹ
        </Button>
      </div>
      {problem && (
        <p role="alert" className="font-semibold text-sp-danger-text">
          {problem}
        </p>
      )}
      <Sheet open={invite !== null} onClose={() => setInvite(null)} title="Gửi lời mời">
        {invite && <InviteCard url={invite.url} expires={invite.expires_at} />}
      </Sheet>
      <Sheet open={pairing} onClose={() => setPairing(false)} title="Ghép điện thoại ba mẹ">
        {pairing && <PairPhone onDone={() => setPairing(false)} />}
      </Sheet>
      <Sheet open={leaving !== null} onClose={() => setLeaving(null)} title={`Gỡ ${leaving?.display_name ?? ""}?`}>
        <p>
          {leaving?.is_phone
            ? "Máy này sẽ không báo cho bạn nữa. Phần nhắc trên máy đó vẫn chạy. Muốn ghép lại thì tạo mã mới."
            : "Họ sẽ không nhận được lời nhờ của bạn nữa. Muốn thêm lại thì gửi lời mời mới."}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="danger" onClick={() => leaving && remove(leaving)}>
            Gỡ khỏi vòng
          </Button>
          <Button variant="line" onClick={() => setLeaving(null)}>
            Giữ lại
          </Button>
        </div>
      </Sheet>
    </section>
  );
}

function InviteCard({ url, expires }: { url: string; expires: string }) {
  const toast = useToast();
  const text = "Vào vòng tin cậy của mình trên SafePause nhé, để khi gặp tin lạ mình hỏi bạn được ngay.";
  return (
    <div className="grid gap-4">
      <p>Ngồi cạnh nhau thì quét mã. Ở xa thì gửi link.</p>
      <div className="mx-auto w-full max-w-60">
        <QrCode path={url} label="Mã QR lời mời" />
      </div>
      {"share" in navigator && (
        <Button size="lg" icon="share" onClick={() => navigator.share({ text, url }).catch(() => {})}>
          Gửi qua Zalo, tin nhắn
        </Button>
      )}
      <Button
        variant="line"
        icon="copy"
        onClick={() =>
          navigator.clipboard.writeText(`${text} ${url}`).then(
            () => toast("Đã chép lời mời."),
            () => toast("Chưa chép được. Bạn giữ vào đường link để chép.", "alert"),
          )
        }
      >
        Chép lời mời
      </Button>
      <p className="text-sp-sm break-all text-sp-mute select-all">{url}</p>
      <p className="text-sp-sm text-sp-mute">Dùng được tới {when(expires)}. Chỉ gửi cho người bạn quen.</p>
    </div>
  );
}

// ---- Thông báo đẩy: giải thích trước, chỉ xin quyền từ một cú chạm ----
function PushSetup() {
  const { me, setMe } = useSession();
  const { platform, installed } = useInstall();
  const [state, setState] = useState<"checking" | "off" | "on" | "denied" | "unsupported">("checking");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const key = useRef<string | null>(null);
  const pushFor = me?.consents.push ? me.id : null;
  const needsInstall = platform === "ios" && !installed;

  useEffect(() => {
    void (async () => {
      if (!("PushManager" in window) || !("Notification" in window)) return setState("unsupported");
      if (Notification.permission === "denied") return setState("denied");
      // Chỉ nói "đang bật" khi máy chủ vừa nhận lại đăng ký này; không thì người thân báo mà máy im.
      setState(pushFor && (await syncPush(pushFor).catch(() => false)) ? "on" : "off");
      // Lấy khóa trước: iOS chỉ cho xin quyền ngay trong cú chạm, không được chờ mạng ở giữa.
      key.current = (await sp.get<{ key: string }>("/push/key").catch(() => null))?.key ?? null;
    })();
  }, [pushFor]);

  async function enable() {
    setBusy(true);
    setProblem(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState(permission === "denied" ? "denied" : "off");
      key.current ??= (await sp.get<{ key: string }>("/push/key")).key;
      const registration = await navigator.serviceWorker.ready;
      await (await registration.pushManager.getSubscription())?.unsubscribe(); // đăng ký cũ gắn khóa máy chủ cũ thì subscribe báo lỗi
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key.current });
      await sp.post("/push/subscribe", subscription.toJSON());
      if (me) writeStore("push-user", me.id);
      if (me && !me.consents.push) setMe(await sp.patch<Me>("/me", { consents: { push: true } }));
      setState("on");
    } catch (error) {
      setProblem(errorText(error));
    } finally {
      setBusy(false);
    }
  }
  async function disable() {
    setBusy(true);
    setProblem(null);
    try {
      await dropPush();
      setState("off");
    } catch (error) {
      setProblem(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  if (state === "checking" && !needsInstall) return null;
  return (
    <section aria-labelledby="bao-tren-may" className="grid gap-4 border-t border-sp-line pt-7">
      <h2 id="bao-tren-may" className="font-serif text-sp-h3">
        Báo ngay trên máy này
      </h2>
      {needsInstall ? (
        <>
          <p>iPhone chỉ cho gửi thông báo khi SafePause đã nằm ở Màn hình chính. Cài trước, rồi mở lại từ biểu tượng đó.</p>
          <ButtonLink href="/cai-dat#man-hinh-chinh" variant="line" icon="download" className="w-fit">
            Cách đưa ra Màn hình chính
          </ButtonLink>
        </>
      ) : state === "unsupported" ? (
        <p>Trình duyệt này chưa nhận được thông báo. Lời nhờ vẫn hiện khi bạn mở trang.</p>
      ) : state === "denied" ? (
        <p>Thông báo đang bị chặn cho SafePause. Mở cài đặt thông báo của máy, tìm SafePause rồi cho phép.</p>
      ) : state === "on" ? (
        <>
          <p className="flex gap-2">
            <Icon name="bell" className="mt-0.5 flex-none" />
            Đang bật. Có người nhờ xem giúp là máy này kêu.
          </p>
          <Button variant="line" size="sm" className="w-fit" busy={busy} busyText="Đang tắt" onClick={disable}>
            Tắt thông báo
          </Button>
        </>
      ) : (
        <>
          <p>Máy kêu khi người trong vòng cần bạn hoặc trả lời bạn, và khi điện thoại đã ghép với vòng ngừng bảo vệ. Không quảng cáo. Thông báo không chứa nội dung tin.</p>
          <Button icon="bell" className="w-fit" busy={busy} busyText="Đang bật" onClick={enable}>
            Bật thông báo
          </Button>
        </>
      )}
      {problem && (
        <p role="alert" className="font-semibold text-sp-danger-text">
          {problem}
        </p>
      )}
    </section>
  );
}
