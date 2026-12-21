import { ButtonLink } from "../ui";

// Năm nhịp của một cuộc gọi lừa đảo và việc từng máy làm được (spec 061 mục 0, 1). Nói đúng giới hạn: iPhone không biết có
// cuộc gọi, phải tự chạm; Android chỉ tự bật khi có số lạ rồi mở app ngân hàng. Chưa có trong mã thì không ghi ở đây.
type Cell = { text: string; off?: boolean };
type Beat = { name: string; says: string } & ({ iphone: Cell; android: Cell } | { both: string; stop?: boolean });

const BEATS: Beat[] = [
  {
    name: "Tạo tin",
    says: "Bà có tên trong đường dây rửa tiền.",
    iphone: { text: "Chưa làm được gì. iPhone không báo có cuộc gọi.", off: true },
    android: { text: "Hiện dòng nhắc: vừa có số lạ gọi tới." },
  },
  {
    name: "Dọa, giục",
    says: "Chiều nay có lệnh bắt.",
    both: "Thấy nghi, bạn phải tự chạm: nút nổi trên iPhone, biểu tượng SafePause trên Android.",
  },
  {
    name: "Cô lập",
    says: "Không được nói với ai. Đừng cúp máy.",
    both: "Trợ lý đưa câu để nói: “Tôi đang bận. Tôi cúp máy, lát tôi tự gọi lại.” Cúp xong, một chạm nhờ người nhà gọi lại.",
    stop: true,
  },
  {
    name: "Đòi tiền",
    says: "Chuyển vào tài khoản an toàn.",
    iphone: { text: "Mở app ngân hàng là câu hỏi tự hiện ra." },
    android: { text: "Nghe số lạ rồi mở app ngân hàng là màn dừng tự bật." },
  },
  {
    name: "Lừa tiếp",
    says: "Đóng phí là lấy lại được tiền.",
    both: "Giờ vàng chỉ việc cần làm ngay và nhắc: đòi phí để lấy lại tiền là lừa lần hai.",
  },
];

export function CallBeats({ demo }: { demo: boolean }) {
  return (
    <section aria-labelledby="cuoc-goi" className="sp-wrap pt-[var(--sp-section)]">
      <h2 id="cuoc-goi" className="max-w-3xl font-serif text-sp-h2">
        Lừa qua điện thoại thì SafePause làm gì?
      </h2>
      <p className="mt-3 max-w-2xl text-sp-mute">
        Trang web không nghe cuộc gọi. SafePause chen vào bằng một câu hỏi, một câu để nói rồi cúp máy, và người nhà gọi lại. Trên Android còn có{" "}
        <a className="sp-link" href="/cai-dat#app-android">
          app tải riêng
        </a>{" "}
        nghe cùng ngay trên máy khi bạn bật.
      </p>
      <div className="sp-beats">
        <p className="sp-beats-head" aria-hidden="true">
          <span>iPhone</span>
          <span>Android</span>
        </p>
        <ol>
          {BEATS.map((beat) => (
            <li key={beat.name} className="sp-beat">
              <p className="sp-beat-say">
                <span>{beat.name}</span> “{beat.says}”
              </p>
              {"both" in beat ? (
                <p className="sp-beat-cell" data-side="both" data-stop={beat.stop}>
                  <span className="sr-only">Cả iPhone và Android: </span>
                  {beat.both}
                </p>
              ) : (
                <>
                  <p className="sp-beat-cell" data-side="ios" data-off={beat.iphone.off}>
                    <span className="sr-only">iPhone: </span>
                    {beat.iphone.text}
                  </p>
                  <p className="sp-beat-cell" data-side="android" data-off={beat.android.off}>
                    <span className="sr-only">Android: </span>
                    {beat.android.text}
                  </p>
                </>
              )}
            </li>
          ))}
        </ol>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 pt-6">
        <p className="max-w-xl text-sp-sm text-sp-mute">Phần tự bật trên Android nằm trong app SafePause cho Android, đang thử nghiệm kín, chưa có trên Google Play.</p>
        {demo && (
          <ButtonLink href="/demo" variant="line" iconEnd="arrow-right">
            Tự thử một cuộc gọi lừa đảo
          </ButtonLink>
        )}
      </div>
    </section>
  );
}
