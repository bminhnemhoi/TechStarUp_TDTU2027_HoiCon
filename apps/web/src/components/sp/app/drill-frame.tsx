import type { ReactNode } from "react";

/** Khung tím và nhãn [DIỄN TẬP] luôn dính trên đầu (CLAUDE.md luật 8). Không truyền `onLeave` thì không có nút "Thoát". Kiểu ở sp-app.css. */
export function DrillFrame({ title, onLeave, children }: { title: string; onLeave?: () => void; children: ReactNode }) {
  return (
    <section aria-label={`Diễn tập: ${title}`} className="sp-drill">
      <header>
        <p className="min-w-0">
          <span className="block font-bold">[DIỄN TẬP]</span>
          <span className="block">{title}</span>
        </p>
        {onLeave && (
          <button type="button" onClick={onLeave} className="flex min-h-12 flex-none items-center gap-1.5 rounded-sp px-2 font-semibold underline underline-offset-4">
            Thoát
          </button>
        )}
      </header>
      {children}
    </section>
  );
}
