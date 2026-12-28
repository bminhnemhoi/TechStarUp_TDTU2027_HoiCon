"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { CALL_ALERT, ICLOUD_LINKS, PAUSE_MENU } from "@/lib/sp/shortcuts";
import { OpenOnPhone } from "./home/open-on-phone";
import { Icon, type IconName } from "./icons";
import { useToast } from "./overlay";
import { useInstall, type Platform } from "./pwa";
import { Button, ButtonLink, Segmented } from "./ui";

// Tên nút và tác vụ lấy nguyên từ docs/research/R6-iphone-dung-luc.md (chuỗi giao diện iOS 26.7.1 và 27.0.1).
// "Hiển thị cảnh báo" = Show Alert: https://support.apple.com/vi-vn/guide/shortcuts/apdb9661c761/ios

type Ios = "26" | "27";
const never = () => () => {};
const useOrigin = () => useSyncExternalStore(never, () => location.origin, () => "");
/** Safari ghi phiên bản thật ở `Version/27.0`; phần "iPhone OS" trong chuỗi này đã bị Apple cố định nên không dùng. */
const useIosVersion = () =>
  useSyncExternalStore<Ios>(
    never,
    () => (Number(/Version\/(\d+)/.exec(navigator.userAgent)?.[1]) >= 27 ? "27" : "26"),
    () => "26",
  );

function Copy({ text }: { text: string }) {
  const toast = useToast();
  return (
    <button
      type="button"
      className="sp-copy"
      aria-label={`Chép: ${text}`}
      onClick={() =>
        navigator.clipboard.writeText(text).then(
          () => toast("Đã chép."),
          () => toast("Chưa chép được. Bạn giữ vào dòng chữ để chép.", "alert"),
        )
      }
    >
      <span>{text}</span>
      <Icon name="copy" size={20} />
    </button>
  );
}

/** Tên nút, tên mục hiện trên máy: in đậm để mắt tìm được ngay. */
const Ui = ({ children }: { children: ReactNode }) => <strong className="font-semibold">{children}</strong>;
/** Đường đi qua nhiều màn. */
const Path = ({ steps }: { steps: string[] }) => (
  <span className="font-semibold">
    {steps.map((step, i) => (
      <span key={step}>
        {i > 0 && <Icon name="chevron-right" size={16} label="rồi" className="mx-0.5 inline align-[-0.15em] text-sp-stop" />}
        {step}
      </span>
    ))}
  </span>
);
const Steps = ({ children }: { children: ReactNode }) => <ol className="sp-steps">{children}</ol>;

/** Một tác vụ trong app Phím tắt, vẽ gần giống khung thật để người dùng so với máy mình. */
function Action({ icon, name, children, level = 0 }: { icon: IconName; name: string; children?: ReactNode; level?: 0 | 1 }) {
  return (
    <li className="sp-action" data-level={level}>
      <Icon name={icon} size={22} className="mt-0.5 flex-none text-sp-stop" />
      <div className="min-w-0">
        <p className="font-semibold">{name}</p>
        {children && <div className="mt-1.5 grid gap-1.5 text-sp-sm text-sp-mute">{children}</div>}
      </div>
    </li>
  );
}
const Token = ({ children }: { children: ReactNode }) => <span className="rounded-md bg-sp-stop-tint px-1.5 py-0.5 font-semibold text-sp-stop-text">{children}</span>;

function Recipe({ name, link, children }: { name: string; link: string | null; children: ReactNode }) {
  return (
    <figure className="sp-recipe">
      <figcaption className="text-sp-sm text-sp-mute">
        Phím tắt <strong className="text-sp-ink">{name}</strong> khi làm xong
      </figcaption>
      <ol className="mt-3 grid gap-2">{children}</ol>
      {link && (
        <ButtonLink href={link} variant="primary" icon="download" className="mt-4 w-full">
          Thêm phím tắt có sẵn
        </ButtonLink>
      )}
    </figure>
  );
}

function Section({ id, title, lead, children, aside }: { id: string; title: string; lead: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="sp-wrap">
      <div className={`border-t border-sp-line py-10 lg:py-14 ${aside ? "grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-16" : ""}`}>
        <div>
          <h2 id={id} className="font-serif text-sp-h3 lg:text-[2.125rem] lg:leading-tight">
            {title}
          </h2>
          <p className="mt-3 max-w-2xl text-sp-mute">{lead}</p>
          {children}
        </div>
        {aside && <div className="lg:sticky lg:top-6 lg:self-start">{aside}</div>}
      </div>
    </section>
  );
}

export function InstallGuide() {
  const install = useInstall();
  const [chosen, setChosen] = useState<Platform | null>(null);
  const device = chosen ?? install.platform ?? "ios";
  return (
    <>
      <div className="sp-wrap pb-10">
        <Segmented<Platform>
          legend="Bạn dùng máy gì?"
          value={device}
          onChange={setChosen}
          options={[
            { value: "ios", label: "iPhone" },
            { value: "android", label: "Android" },
            { value: "desktop", label: "Máy tính" },
          ]}
        />
      </div>
      {device === "ios" ? <IosGuide installed={install.installed} /> : device === "android" ? <AndroidGuide {...install} /> : <DesktopGuide {...install} />}
    </>
  );
}

function IosGuide({ installed }: { installed: boolean }) {
  const origin = useOrigin();
  const detected = useIosVersion();
  const [picked, setPicked] = useState<Ios | null>(null);
  const ios = picked ?? detected;
  return (
    <>
      <Section id="man-hinh-chinh" title="Đưa SafePause ra Màn hình chính" lead={installed ? "Máy này đã cài rồi. Bạn làm tiếp phần dưới." : "Mở như một ứng dụng, nhận được thông báo khi người nhà trả lời."}>
        <Steps>
          <li>
            Mở trang này bằng <Ui>Safari</Ui>, chạm nút <Ui>Chia sẻ</Ui>.
          </li>
          <li>
            Chọn <Ui>Thêm vào Màn hình chính</Ui>.
          </li>
          <li>
            Để bật mục <Ui>Mở dưới dạng ứng dụng web</Ui>, rồi chạm <Ui>Thêm</Ui>.
          </li>
        </Steps>
      </Section>

      <Section
        id="go-lung-may"
        title="Gõ lưng máy khi đang xem tin"
        lead="Đang đọc tin nhắn lạ, gõ hai lần vào lưng máy là có kết quả. Cần iPhone XS, XR trở lên và iOS 18 trở lên để máy đọc được chữ tiếng Việt."
        aside={
          <Recipe name="Hỏi SafePause" link={ICLOUD_LINKS.ask}>
            <Action icon="device" name="Chụp ảnh màn hình" />
            <Action icon="image" name="Trích xuất văn bản từ hình ảnh">
              <p>
                từ <Token>Ảnh chụp màn hình</Token>
              </p>
            </Action>
            <Action icon="link" name="Mã hóa URL">
              <p>
                <Token>Văn bản từ hình ảnh</Token>
              </p>
            </Action>
            <Action icon="globe" name="Mở URL">
              <p>Gõ liền nhau, không có dấu cách:</p>
              <Copy text={`${origin}/app#t=`} />
              <p>
                <Token>Kết quả của Mã hóa URL</Token>
              </p>
              <Copy text="&c=shortcut" />
            </Action>
          </Recipe>
        }
      >
        <Steps>
          <li>
            Mở app <Ui>Phím tắt</Ui>, chạm dấu <Ui>+</Ui>, đặt tên <Ui>Hỏi SafePause</Ui>.
          </li>
          <li>Thêm bốn tác vụ theo đúng thứ tự trong khung. Gõ tên vào ô tìm kiếm là ra.</li>
          <li>
            Ở tác vụ <Ui>Mở URL</Ui>: dán đoạn đầu, chèn biến kết quả của <Ui>Mã hóa URL</Ui>, rồi dán đoạn cuối.
          </li>
          <li>
            Chạm <Ui>Xong</Ui>. Chạy thử một lần trong app Phím tắt và cho phép những quyền iPhone hỏi.
          </li>
          <li>
            Gán vào lưng máy: <Path steps={["Cài đặt", "Trợ năng", "Cảm ứng", "Chạm vào mặt sau", "Chạm hai lần", "Hỏi SafePause"]} />. Hay chạm nhầm thì chọn <Ui>Chạm ba lần</Ui>.
          </li>
        </Steps>
        <details className="sp-faq mt-6 border-t border-sp-line">
          <summary>
            Muốn có SafePause trong bảng chia sẻ
            <Icon name="plus" />
          </summary>
          <div className="pb-5">
            <p className="text-sp-mute">Giữ vào một tin hay một ảnh, chọn Chia sẻ, rồi chọn phím tắt này. Tạo thành một phím tắt riêng:</p>
            <Steps>
              <li>
                Tạo phím tắt mới tên <Ui>Gửi SafePause</Ui>, chạm biểu tượng thông tin, bật <Ui>{ios === "27" ? "Hiển thị trong Bảng chia sẻ" : "Trong Bảng chia sẻ"}</Ui>.
              </li>
              <li>
                Ở tác vụ nhận đầu vào vừa hiện ra, chỉ giữ <Ui>Hình ảnh</Ui>, <Ui>Văn bản</Ui> và <Ui>URL</Ui>.
              </li>
              <li>
                Thêm tác vụ <Ui>Nếu</Ui>: <Ui>Đầu vào phím tắt</Ui> là hình ảnh thì <Ui>Trích xuất văn bản từ hình ảnh</Ui>, không thì dùng thẳng <Ui>Đầu vào phím tắt</Ui>.
              </li>
              <li>
                Thêm <Ui>Mã hóa URL</Ui> và <Ui>Mở URL</Ui> như trên.
              </li>
            </Steps>
          </div>
        </details>
      </Section>

      <Section
        id="khoang-dung"
        title="Câu hỏi khi mở app ngân hàng"
        lead="Mở app ngân hàng là iPhone hỏi một câu. Câu hỏi và lời nhắc chạy ngay trên máy, không cần mạng."
        aside={
          <Recipe name="Khoảng dừng" link={ICLOUD_LINKS.pause}>
            <Action icon="menu" name="Chọn từ menu">
              <p>Lời nhắc:</p>
              <Copy text={PAUSE_MENU.prompt} />
            </Action>
            <Action icon="chevron-right" name={PAUSE_MENU.no} level={1}>
              <p>Để trống. App ngân hàng vẫn ở trước mặt.</p>
            </Action>
            <Action icon="chevron-right" name={PAUSE_MENU.yes} level={1} />
            <Action icon="alert" name="Hiển thị cảnh báo" level={1}>
              <Copy text={PAUSE_MENU.alert} />
            </Action>
            <Action icon="globe" name="Mở URL" level={1}>
              <Copy text={`${origin}${PAUSE_MENU.path}`} />
            </Action>
          </Recipe>
        }
      >
        <div className="mt-5">
          <Segmented<Ios>
            legend="Phiên bản iOS"
            value={ios}
            onChange={setPicked}
            options={[
              { value: "26", label: "iOS 26" },
              { value: "27", label: "iOS 27" },
            ]}
          />
          <p className="mt-2 text-sp-sm text-sp-mute">
            Xem phiên bản ở <Path steps={["Cài đặt", "Cài đặt chung", "Giới thiệu"]} />.
          </p>
        </div>
        {ios === "26" ? (
          <Steps>
            <li>
              Mở <Path steps={["Phím tắt", "Tự động hóa"]} />, chạm dấu <Ui>+</Ui>. Nếu máy hiện <Ui>Tạo mục tự động hóa cá nhân</Ui> thì chạm vào đó, rồi chọn <Ui>Ứng dụng</Ui>.
            </li>
            <li>
              Chạm <Ui>Chọn</Ui>, đánh dấu các app ngân hàng và ví. Giữ <Ui>Được mở</Ui>, bỏ chọn mục khi đóng app.
            </li>
            <li>
              Chọn <Ui>Chạy ngay lập tức</Ui>, chạm <Ui>Tiếp</Ui>.
            </li>
            <li>Tạo tự động hóa trống, thêm các tác vụ theo khung.</li>
            <li>
              Chạm <Ui>Xong</Ui>, rồi mở app ngân hàng để thử.
            </li>
          </Steps>
        ) : (
          <Steps>
            <li>
              Mở <Ui>Phím tắt</Ui>, chạm dấu <Ui>+</Ui>, đặt tên <Ui>Khoảng dừng</Ui>, thêm các tác vụ theo khung.
            </li>
            <li>
              Vẫn trong màn hình sửa, chạm <Ui>Tự động hóa</Ui>, chọn <Path steps={["Ứng dụng", "Được mở"]} />, rồi đánh dấu các app ngân hàng và ví.
            </li>
            <li>
              Vào <Path steps={["Sửa", "Thông tin", "Quyền riêng tư"]} />, bật <Ui>Cho phép chạy khi bị khóa</Ui> để iPhone không hỏi lại mỗi lần.
            </li>
            <li>Mở app ngân hàng để thử.</li>
          </Steps>
        )}
        <p className="mt-6 flex max-w-2xl gap-3 rounded-sp bg-sp-warn-tint p-4">
          <Icon name="alert" className="mt-0.5 flex-none text-sp-warn-text" />
          <span>
            Đừng thêm tác vụ <Ui>Mở ứng dụng</Ui> trỏ về app ngân hàng. Phím tắt sẽ tự gọi lại chính nó, không dừng được.
          </span>
        </p>
      </Section>

      <Section
        id="dang-nghe-may"
        title="Nút nổi khi đang nghe máy"
        lead="Đang nghe một cuộc gọi thấy nghi, chạm nút tròn nổi trên màn hình là có câu để nói rồi cúp máy. iPhone không tự biết có cuộc gọi, nên phải tự chạm."
        aside={
          <Recipe name="Đang nghe máy" link={ICLOUD_LINKS.call}>
            <Action icon="alert" name="Hiển thị cảnh báo">
              <Copy text={CALL_ALERT.text} />
            </Action>
            <Action icon="globe" name="Mở URL">
              <Copy text={`${origin}${CALL_ALERT.path}`} />
            </Action>
          </Recipe>
        }
      >
        <Steps>
          <li>
            Mở app <Ui>Phím tắt</Ui>, chạm dấu <Ui>+</Ui>, đặt tên <Ui>Đang nghe máy</Ui>, thêm hai tác vụ theo khung.
          </li>
          <li>
            Chạm <Ui>Xong</Ui>. Chạy thử một lần trong app Phím tắt và cho phép những quyền iPhone hỏi.
          </li>
          <li>
            Bật nút nổi: <Path steps={["Cài đặt", "Trợ năng", "Cảm ứng", "AssistiveTouch"]} />, bật <Ui>AssistiveTouch</Ui>.
          </li>
          <li>
            Cùng trang đó, chạm <Ui>Chạm một lần</Ui> rồi chọn <Ui>Đang nghe máy</Ui>.
          </li>
          <li>Gọi thử cho một người nhà, chạm nút nổi khi đang nói để xem câu nhắc có hiện không.</li>
        </Steps>
        <p className="mt-6 max-w-2xl text-sp-mute">Đây là nút bấm có sẵn của iPhone. SafePause không đọc màn hình và không xin quyền Trợ năng nào.</p>
        <p className="mt-4 max-w-2xl">
          Dặn bố mẹ thêm một câu: “SafePause không bao giờ gọi điện cho bác.” Ai xưng là SafePause gọi tới là giả.
        </p>
        <p className="mt-4 max-w-2xl">
          Bạn đứng cạnh lúc bố mẹ đang nghe máy?{" "}
          <a href="/goi?cho=nguoi-nha" className="sp-link">
            Mở tấm biển chữ to
          </a>{" "}
          rồi giơ trước mặt bố mẹ.
        </p>
      </Section>

      <section aria-labelledby="noi-that" className="sp-wrap">
       <div className="sp-text border-t border-sp-line py-10 lg:py-14">
        <h2 id="noi-that" className="font-serif text-sp-h3">
          Nói trước cho khỏi bực
        </h2>
        <ul>
          <li>Rời app ngân hàng sang tin nhắn lấy mã rồi quay lại, iPhone sẽ hỏi thêm lần nữa. Vì vậy nên bật cho người dễ bị nhắm tới, như bố mẹ hay ông bà.</li>
          <li>Đây là lời nhắc, không phải ổ khóa. Chọn “Không” là chuyển tiền như thường.</li>
          <li>iPhone không cho ứng dụng biết bạn đang nghe ai, nên SafePause không tự phát hiện được cuộc gọi lừa đảo.</li>
          <li>Phím tắt mở SafePause trong Safari, không mở biểu tượng ngoài Màn hình chính. Kết quả như nhau.</li>
          <li>Các bước này viết theo tài liệu của Apple cho iOS 26 và iOS 27, chúng tôi còn đang thử trên máy thật. Máy bạn hiện khác thì cứ tìm theo tên tác vụ.</li>
        </ul>
       </div>
      </section>
    </>
  );
}

function InstallButton({ canPrompt, installed, install }: Pick<ReturnType<typeof useInstall>, "canPrompt" | "installed" | "install">) {
  if (installed)
    return (
      <p className="mt-5 flex items-center gap-2 font-semibold text-sp-safe-text">
        <Icon name="check" />
        Máy này đã cài SafePause.
      </p>
    );
  if (!canPrompt) return null;
  return (
    <Button variant="stop" size="lg" icon="download" className="mt-5" onClick={() => void install()}>
      Cài SafePause
    </Button>
  );
}

function AndroidGuide(props: ReturnType<typeof useInstall>) {
  return (
    <>
      <Section id="cai-android" title="Cài lên điện thoại" lead="Không cần CH Play, không xin quyền đọc tin nhắn hay cuộc gọi.">
        <InstallButton {...props} />
        {!props.installed && (
          <Steps>
            <li>
              Mở trang này bằng <Ui>Chrome</Ui>, chạm nút ba chấm ở góc trên.
            </li>
            <li>
              Chọn <Ui>Cài đặt ứng dụng</Ui> hoặc <Ui>Thêm vào màn hình chính</Ui>, tùy máy.
            </li>
            <li>SafePause hiện ra cùng các ứng dụng khác.</li>
          </Steps>
        )}
      </Section>
      <Section id="chia-se-android" title="Thấy tin lạ thì bấm Chia sẻ" lead="Cài xong, SafePause có mặt trong bảng chia sẻ của máy.">
        <Steps>
          <li>Giữ vào tin nhắn, đường link hoặc ảnh chụp màn hình.</li>
          <li>
            Chọn <Ui>Chia sẻ</Ui>, rồi chọn <Ui>SafePause</Ui>.
          </li>
          <li>Ảnh được đọc chữ ngay trên máy, không gửi đi đâu.</li>
        </Steps>
      </Section>
      <Section
        id="dung-android"
        title="Mở khoảng dừng từ biểu tượng"
        lead="Giữ vào biểu tượng SafePause ngoài màn hình chính, chọn “Khoan chuyển tiền đã”. Đang nghe một cuộc gọi thấy nghi thì chọn “Đang nghe máy lạ”. Hai trang này mở được cả khi mất mạng."
      >
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink href="/dung" variant="line">
            Xem thử khoảng dừng
          </ButtonLink>
          <ButtonLink href="/goi" variant="line">
            Xem thử trợ lý cuộc gọi
          </ButtonLink>
        </div>
        <p className="mt-6 max-w-2xl">Dặn bố mẹ thêm một câu: “SafePause không bao giờ gọi điện cho bác.” Ai xưng là SafePause gọi tới là giả.</p>
      </Section>
    </>
  );
}

function DesktopGuide(props: ReturnType<typeof useInstall>) {
  return (
    <Section id="may-tinh" title="SafePause hợp nhất với điện thoại" lead="Tin nhắn và app ngân hàng nằm trên điện thoại, nên cài ở đó trước. Máy tính vẫn dán tin vào kiểm được như thường." aside={<OpenOnPhone />}>
      <InstallButton {...props} />
      <div className="mt-5 flex flex-wrap gap-3">
        <ButtonLink href="/app" variant="primary">
          Kiểm tin trên máy này
        </ButtonLink>
      </div>
    </Section>
  );
}
