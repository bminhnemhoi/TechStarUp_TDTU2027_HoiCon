import type { Metadata } from "next";
import { ProcedureList } from "@/components/sp/app/procedure-screen";
import { PROCEDURES } from "@/lib/sp/procedures";

export const metadata: Metadata = { title: "Làm thủ tục đúng kênh" };

export default function Page() {
  const { reviewed, checkedAt } = PROCEDURES[0];
  return <ProcedureList topics={PROCEDURES.map(({ id, short, icon }) => ({ id, short, icon }))} reviewed={reviewed} checkedAt={checkedAt} />;
}
