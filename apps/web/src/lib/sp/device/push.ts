// Đăng ký nhận thông báo của riêng trình duyệt này. Không chờ `serviceWorker.ready`: trang không có service worker thì nó treo mãi.
import { sp } from "../api";
import { readStore } from "./store";

async function current(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker?.getRegistration();
  return (await registration?.pushManager?.getSubscription()) ?? null;
}

/**
 * Máy đã bật thì khai lại với máy chủ, vì lúc đăng xuất máy chủ đã gỡ. Chỉ khai cho đúng người từng bấm Bật ở máy này; máy
 * chủ đọc lại sổ đồng ý và từ chối nếu họ đã tắt ở máy khác.
 */
export async function syncPush(userId: string): Promise<boolean> {
  const subscription = readStore("push-user") === userId ? await current() : null;
  if (!subscription) return false;
  await sp.post("/push/subscribe", { ...subscription.toJSON(), resync: true });
  return true;
}

/** Đăng xuất: máy chủ gỡ đăng ký của máy này cùng lúc với phiên. Thoát không được thì thông báo vẫn nguyên. */
export async function signOut(): Promise<void> {
  const endpoint = (await current().catch(() => null))?.endpoint;
  await sp.post("/auth/logout", endpoint ? { endpoint } : undefined);
}

/** Tắt ở máy này. Gỡ ở trình duyệt trước: máy chủ không nghe được thì lần đẩy sau cũng nhận 410 và tự bỏ. */
export async function dropPush(): Promise<void> {
  const subscription = await current();
  if (!subscription) return;
  await subscription.unsubscribe();
  await sp.del("/push/subscribe", { endpoint: subscription.endpoint }).catch(() => {});
}
