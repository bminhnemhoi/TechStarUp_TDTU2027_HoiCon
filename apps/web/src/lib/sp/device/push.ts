// Đăng ký nhận thông báo của riêng trình duyệt này. Không chờ `serviceWorker.ready`: trang không có service worker thì nó treo mãi.
import { sp } from "../api";

async function current(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker?.getRegistration();
  return (await registration?.pushManager?.getSubscription()) ?? null;
}

/**
 * Máy đã bật thì khai lại với máy chủ: máy chủ có thể đã gỡ (tắt đồng ý rồi bật lại, đổi người đăng nhập) mà trình duyệt
 * không hay. Chỉ gọi khi sổ đồng ý đang cho phép, vì máy chủ ghi đồng ý theo lời gọi này.
 */
export async function syncPush(): Promise<boolean> {
  const subscription = await current();
  if (!subscription) return false;
  await sp.post("/push/subscribe", subscription.toJSON());
  return true;
}

/** Tắt ở máy này. Gỡ ở trình duyệt trước: máy chủ không nghe được thì lần đẩy sau cũng nhận 410 và tự bỏ. */
export async function dropPush(): Promise<void> {
  const subscription = await current();
  if (!subscription) return;
  await subscription.unsubscribe();
  await sp.del("/push/subscribe", { endpoint: subscription.endpoint }).catch(() => {});
}
