"use client";

import { useCallback, useEffect, useState } from "react";
import { SpApiError, errorText, sp } from "@/lib/sp/api";
import { ButtonLink, Button, ErrorState, Select, Skeleton } from "../ui";
import { useSession } from "./session";
import { Ended } from "./shared-alert";

const RELATIONS = ["Con", "Cháu", "Vợ hoặc chồng", "Anh chị em", "Bố mẹ", "Họ hàng", "Bạn thân"].map((value) => ({ value, label: value }));

export function InviteScreen({ code }: { code: string }) {
  const { status, refresh } = useSession();
  const path = `/invites/${encodeURIComponent(code)}`;
  const [invite, setInvite] = useState<{ circle_name: string; owner_name: string } | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [relation, setRelation] = useState(RELATIONS[0].value);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);
  const load = useCallback(() => {
    setFailure(null);
    sp.get<{ circle_name: string; owner_name: string }>(path).then(setInvite, setFailure);
  }, [path]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu từ máy chủ
  useEffect(load, [load]);

  if (failure instanceof SpApiError && [404, 410, 422].includes(failure.status)) return <Ended title="Lời mời này không còn dùng được">Nhờ người mời gửi lại một link mới.</Ended>;
  if (failure) return <ErrorState error={failure} onRetry={load} />;
  if (!invite || status === "loading") return <Skeleton lines={6} />;
  if (joined)
    return (
      <div className="grid gap-5" role="status">
        <h1 className="font-serif text-sp-h1">Bạn đã vào vòng của {invite.owner_name}</h1>
        <p>Khi {invite.owner_name} gặp tin lạ và bấm “Hỏi người thân”, bạn sẽ thấy lời nhờ. Bật thông báo để máy kêu ngay.</p>
        <ButtonLink href="/app/vong-tin-cay" size="lg" icon="bell" className="w-fit">
          Bật thông báo
        </ButtonLink>
      </div>
    );

  const back = `?tiep=${encodeURIComponent(`/moi/${code}`)}`;
  return (
    <div className="grid gap-6">
      <h1 className="font-serif text-sp-h1">{invite.owner_name} muốn hỏi bạn mỗi khi gặp tin lạ</h1>
      <ul className="grid list-disc gap-2 pl-6">
        <li>Bạn chỉ nhận tin mà {invite.owner_name} chủ động gửi nhờ xem, đã che số điện thoại và số tài khoản.</li>
        <li>Không ai trong vòng thấy cuộc gọi, vị trí hay tiền của nhau.</li>
        <li>Rời vòng lúc nào cũng được.</li>
      </ul>
      {status === "user" ? (
        <form
          className="grid max-w-md gap-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setProblem(null);
            try {
              await sp.post(`${path}/accept`, { relation });
              setJoined(true);
              void refresh();
            } catch (error) {
              setProblem(errorText(error));
            } finally {
              setBusy(false);
            }
          }}
        >
          <Select label={`Bạn là gì của ${invite.owner_name}?`} options={RELATIONS} value={relation} onChange={(event) => setRelation(event.target.value)} error={problem} />
          <Button type="submit" size="lg" busy={busy} busyText="Đang vào vòng">
            Vào {invite.circle_name}
          </Button>
        </form>
      ) : (
        <div className="grid gap-3">
          <p>Cần một tài khoản để lời nhờ tới đúng máy của bạn.</p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href={`/dang-ky${back}`} size="lg">
              Tạo tài khoản
            </ButtonLink>
            <ButtonLink href={`/dang-nhap${back}`} size="lg" variant="line">
              Đã có tài khoản
            </ButtonLink>
          </div>
        </div>
      )}
    </div>
  );
}
