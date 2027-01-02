import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { Icon } from "./icons";

// Bản cài nằm ở public/tai/ (không vào git, scripts/build-safepause-apk.sh chép vào trước khi dựng web). Đọc lúc dựng
// trang để in kích thước và SHA-256 cho người tải tự đối chiếu; chưa có tệp thì hiện trạng thái "đang chuẩn bị".
const APK = "/tai/SafePause.apk";

function apkInfo(): { mb: string; sha256: string; signer: string | null } | null {
  try {
    const file = join(process.cwd(), "public", APK);
    const mb = (statSync(file).size / 1024 / 1024).toFixed(0);
    return { mb, sha256: createHash("sha256").update(readFileSync(file)).digest("hex"), signer: signerOf() };
  } catch {
    return null;
  }
}

// Vân tay chứng chỉ ký do scripts/build-safepause-apk.sh ghi ra: bản "cập nhật" giả ký bằng khóa khác sẽ lệch số này.
function signerOf(): string | null {
  try {
    return readFileSync(join(process.cwd(), "public", "tai", "SafePause.cert.txt"), "utf8").trim() || null;
  } catch {
    return null;
  }
}

const STEPS = [
  "Bấm nút Tải SafePause cho Android, mở tệp vừa tải. Máy hỏi thì cho phép trình duyệt cài ứng dụng.",
  "Mở SafePause, đọc phần giải thích rồi bấm Tôi đồng ý.",
  "Bật ba việc app chỉ ra: cho dùng micro, bật SafePause trong Trợ năng, cho SafePause xem số gọi đến. Nếu nút trong Trợ năng bị mờ: vào Thông tin ứng dụng, bấm ⋮, chọn Cho phép chế độ cài đặt bị hạn chế.",
  "Đăng nhập bằng tài khoản SafePause trên trang này, chọn mức báo người thân.",
  "Bấm Thử ngay rồi đọc to: \"Tôi là cảnh sát an ninh mạng\". Thấy cảnh báo là xong.",
];

const FLOW = [
  { icon: "phone", title: "Trước khi nghe máy", body: "Số lạ gọi tới: SafePause hiện ngay lời nhắc, báo nếu là số nước ngoài, số bị giả hoặc số bác đã đánh dấu lừa đảo." },
  { icon: "mic", title: "Trong cuộc gọi", body: "SafePause nghe cùng ngay trên máy. Người gọi xưng công an, đòi chuyển tiền, đòi mã OTP hay dặn giữ bí mật: cảnh báo hiện lên kèm cụm dấu hiệu vừa nghe được." },
  { icon: "users", title: "Báo người thân", body: "Theo mức bác chọn: tự báo con cháu khi có dấu hiệu, báo cả khi đang nghe số lạ, hoặc chỉ khi bác bấm nút. Lời nhắn chỉ gồm các cụm dấu hiệu và 3 số cuối của số gọi tới." },
] as const;

export function AndroidApp() {
  const info = apkInfo();
  return (
    <section id="app-android" aria-labelledby="app-android-h" className="sp-wrap pb-[var(--sp-section)]">
      <div className="grid gap-8 rounded-sp border-2 border-sp-deep p-[clamp(1.25rem,4vw,3rem)] lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        <div>
          <p className="text-sp-sm font-semibold tracking-wide text-sp-stop uppercase">Mới · Android 10 trở lên</p>
          <h2 id="app-android-h" className="mt-2 font-serif text-sp-h2">
            SafePause nghe cùng khi số lạ gọi
          </h2>
          <p className="mt-4 max-w-xl text-sp-lead">Ứng dụng cho Android, tải thẳng từ trang này. Chỉ nghe khi bác đồng ý, ngay trên máy. Không ghi âm, không lưu, không gửi âm thanh hay lời nói ra khỏi máy.</p>
          <ul className="mt-6 grid gap-5">
            {FLOW.map((item) => (
              <li key={item.title} className="grid grid-cols-[2rem_1fr] gap-3">
                <Icon name={item.icon} size={26} className="mt-0.5 text-sp-stop" />
                <span>
                  <strong className="block text-sp-h4">{item.title}</strong>
                  <span className="text-sp-mute">{item.body}</span>
                </span>
              </li>
            ))}
          </ul>
          <div role="note" className="mt-8 grid grid-cols-[2rem_1fr] gap-3 rounded-sp bg-sp-sand p-4">
            <Icon name="shield" size={26} className="mt-0.5 text-sp-stop" />
            <p>
              <strong>SafePause không bao giờ gọi điện hay nhắn tin bảo bác cài app hoặc bật Trợ năng.</strong> Ai gọi tới bảo làm vậy, bác cúp máy. Bác cài cùng con cháu, cài xong thì tắt quyền cài ứng dụng của trình duyệt.
            </p>
          </div>
          {info ? (
            <div className="mt-8">
              <a href={APK} download className="sp-btn" data-variant="stop" data-size="lg">
                <Icon name="download" size={26} />
                <span>Tải SafePause cho Android ({info.mb} MB)</span>
              </a>
              <p className="mt-3 text-sp-sm text-sp-mute">
                Phiên bản thử nghiệm 0.1. Mã kiểm tra SHA-256: <code className="break-all">{info.sha256}</code>
              </p>
              {info.signer ? (
                <p className="mt-1 text-sp-sm text-sp-mute">
                  Vân tay khóa ký: <code className="break-all">{info.signer}</code>
                </p>
              ) : null}
            </div>
          ) : (
            <p className="mt-8 rounded-sp bg-sp-sand p-4" role="status">
              Bản cài đang được chuẩn bị. Bác quay lại sau ít phút nhé.
            </p>
          )}
        </div>
        <div className="sp-text">
          <h3 className="font-serif text-sp-h3">Cài trong 5 bước</h3>
          <ol className="list-decimal pl-6 marker:font-semibold marker:text-sp-stop">
            {STEPS.map((step) => (
              <li key={step} className="pl-1">
                {step}
              </li>
            ))}
          </ol>
          <h3 className="font-serif text-sp-h3">Nói thật trước khi cài</h3>
          <ul>
            <li>Bản này không có trên Google Play: Play không cho ứng dụng dùng Trợ năng vào việc nghe cùng cuộc gọi, nên SafePause phát hành ở đây.</li>
            <li>Micro nghe rõ người gọi nhất khi bật loa ngoài. App có nút bật loa ngay trên thẻ cảnh báo.</li>
            <li>Micro thu cả giọng bác, người gọi và tiếng xung quanh. App chỉ so với danh sách cụm hay gặp trong lừa đảo, không lưu và không gửi đi.</li>
            <li>Mặc định chỉ nghe khi số lạ gọi. Muốn nghe cả cuộc gọi Zalo, Messenger hay người trong danh bạ thì bật trong app.</li>
            <li>Nhận dạng giọng nói có thể sót hoặc nhầm. Cảnh báo là lời nhắc dừng lại, không thay được việc bác tự hỏi lại con cháu.</li>
            <li>iPhone chưa làm được: iOS không cho ứng dụng nào nghe micro khi đang có cuộc gọi. Trên iPhone, bác dùng nút nổi và trợ lý cuộc gọi ở phần dưới.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
