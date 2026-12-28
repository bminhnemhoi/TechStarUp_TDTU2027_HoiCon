/** A background refresh or a momentary scroll through the inbox must not stop the next alert. */
export function observeAlertView(summary: HTMLElement, seen: () => Promise<void>): () => void {
  if (typeof IntersectionObserver === "undefined") return () => undefined;
  let visible = false;
  let disposed = false;
  let sending = false;
  let timer: number | undefined;

  function schedule(): void {
    window.clearTimeout(timer);
    if (!disposed && !sending && visible && document.visibilityState === "visible" && document.hasFocus()) {
      timer = window.setTimeout(send, 1000);
    }
  }

  function send(): void {
    if (disposed || !visible || document.visibilityState !== "visible" || !document.hasFocus()) return;
    sending = true;
    void seen().then(stop, () => {
      // No confirmation means delivery continues. Retry only if the person comes back.
      sending = false;
    });
  }

  const observer = new IntersectionObserver((entries) => {
    const entry = entries.at(-1);
    visible = !!entry?.isIntersecting && entry.intersectionRatio >= 0.15;
    schedule();
  }, { threshold: 0.15 });

  function stop(): void {
    disposed = true;
    window.clearTimeout(timer);
    observer.disconnect();
    document.removeEventListener("visibilitychange", schedule);
    window.removeEventListener("focus", schedule);
    window.removeEventListener("blur", schedule);
  }

  observer.observe(summary);
  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("focus", schedule);
  window.addEventListener("blur", schedule);
  return stop;
}
