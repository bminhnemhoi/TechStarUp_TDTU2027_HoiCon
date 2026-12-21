// Nói thay gõ và đọc to. Cả hai chỉ là lớp thêm: không có thì nút biến mất, mọi việc vẫn làm được bằng tay.
// Lưu ý riêng tư: nhận dạng giọng nói của trình duyệt có thể gửi âm thanh tới Apple hoặc Google; màn hình phải nói rõ.

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
};

function recognitionApi(): (new () => Recognition) | null {
  const w = globalThis as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  // Web app đã cài trên iOS có tên API nhưng gọi thì không chạy: ẩn luôn.
  const iosInstalled = (globalThis.navigator as { standalone?: boolean } | undefined)?.standalone === true;
  return iosInstalled ? null : (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null);
}

export const canDictate = () => recognitionApi() !== null;

export function dictate(handlers: { onText: (text: string) => void; onEnd: (error: string | null) => void }): () => void {
  const Api = recognitionApi();
  if (!Api) {
    handlers.onEnd("Máy này chưa hỗ trợ nói. Bạn gõ giúp nhé.");
    return () => {};
  }
  const recognition = new Api();
  recognition.lang = "vi-VN";
  recognition.interimResults = true;
  recognition.continuous = true;
  let error: string | null = null;
  recognition.onresult = ({ results }) => handlers.onText(Array.from(results, (result) => result[0].transcript).join(" ").trim());
  recognition.onerror = (event) => {
    if (event.error === "aborted") return;
    error =
      event.error === "not-allowed" || event.error === "service-not-allowed"
        ? "Bạn chưa cho phép dùng micro. Mở Cài đặt của trình duyệt để bật, hoặc gõ thay."
        : "Chưa nghe rõ. Bạn nói lại hoặc gõ giúp nhé.";
  };
  recognition.onend = () => handlers.onEnd(error);
  try {
    recognition.start();
  } catch {
    handlers.onEnd("Chưa bật được micro. Bạn gõ giúp nhé.");
  }
  return () => recognition.stop();
}

export const canSpeak = () => typeof globalThis.speechSynthesis !== "undefined";

/** Đọc to bằng giọng tiếng Việt có sẵn trên máy. Trả hàm dừng. Phải gọi từ một cú chạm (iOS chặn tự phát tiếng). */
export function speak(text: string, onEnd: () => void = () => {}): () => void {
  if (!canSpeak()) {
    onEnd();
    return () => {};
  }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "vi-VN";
  utterance.rate = 0.95;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-").toLowerCase().startsWith("vi"));
  if (voice) utterance.voice = voice;
  utterance.onend = utterance.onerror = () => onEnd();
  speechSynthesis.speak(utterance);
  return () => speechSynthesis.cancel();
}
