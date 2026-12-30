import type { Metadata } from "next";
import { ProcedureScreen } from "@/components/sp/app/procedure-screen";
import { BANK_PHONES } from "@/lib/sp/call-playbook";
import { PROCEDURES } from "@/lib/sp/procedures";

// Bảy trang dựng sẵn lúc build; địa chỉ lạ là 404. Service worker lưu cả bảy để mở được khi mất mạng.
export const dynamicParams = false;
export const generateStaticParams = () => PROCEDURES.map(({ id }) => ({ id }));

const find = async ({ params }: PageProps<"/app/thu-tuc/[id]">) => {
  const { id } = await params;
  return PROCEDURES.find((topic) => topic.id === id)!; // dynamicParams = false: id lạ không tới được đây
};

export async function generateMetadata(props: PageProps<"/app/thu-tuc/[id]">): Promise<Metadata> {
  return { title: `${(await find(props)).short}: làm đúng kênh` };
}

export default async function Page(props: PageProps<"/app/thu-tuc/[id]">) {
  const topic = await find(props);
  return <ProcedureScreen topic={topic} banks={topic.official.some(({ value }) => value === "banks:*") ? BANK_PHONES : undefined} />;
}
