// "Làm thủ tục đúng kênh" (docs/research/R18-thu-tuc-cong-an-toan.md mục 8). CHỈ import từ trang tĩnh (server component):
// mỗi trang nhận đúng mục của nó. Chỉ là hướng dẫn, không bao giờ đổi mức rủi ro và không nói một cuộc gọi là thật.
import file from "../../../../../data/safepause/procedures.vn.json";
import type { IconName } from "@/components/sp/icons";

export type Cited = { text: string; url: string; /** "Bộ Công an, 7/2025". */ source: string };
export type Official = { kind: string; name: string; value: string; publisher?: string; stores: { ios?: string; android?: string } };
export type Procedure = {
  id: string;
  /** Tên ngắn trên hàng chọn. */
  short: string;
  icon: IconName;
  title: string;
  /** "Theo …, họ không". */
  org: string;
  steps: string[];
  never: Cited[];
  scams: Cited[];
  official: Official[];
  /** Ngày kiểm cũ nhất trong cả tệp, dạng 21/12/2026. */
  checkedAt: string;
  reviewed: boolean;
};

const LOOK: Record<string, Pick<Procedure, "short" | "icon" | "org">> = {
  vneid: { short: "VNeID, căn cước", icon: "user", org: "công an" },
  bhxh: { short: "Bảo hiểm xã hội, thẻ y tế", icon: "heart", org: "Bảo hiểm xã hội Việt Nam" },
  thue: { short: "Thuế", icon: "edit", org: "cơ quan thuế" },
  dien_luc: { short: "Tiền điện", icon: "bolt", org: "ngành điện" },
  ngan_hang: { short: "Ngân hàng: khuôn mặt", icon: "bank", org: "công an và ngân hàng" },
  dich_vu_cong: { short: "Phạt nguội, dịch vụ công", icon: "globe", org: "công an" },
  buu_chinh: { short: "Bưu điện, giao hàng", icon: "mail", org: "Bưu điện Việt Nam" },
};

// Tên nơi đăng và tháng/năm, chép từ mục "Nguồn" của R18. Đây là lời nói trong một cảnh báo có ngày, không phải cam kết mãi
// mãi, nên thiếu dòng ở đây là hỏng lúc build. Khóa là đoạn riêng của địa chỉ (trang thuế có địa chỉ dài vài trăm ký tự).
const SOURCES: [part: string, label: string][] = [
  ["d22-t45880", "Bộ Công an, 7/2025"],
  ["10223100617184122", "Báo Chính phủ, 10/2023"],
  ["hatinh.gov.vn", "Cổng thông tin Hà Tĩnh, 12/2023"],
  ["post1619426", "Tiền Phong, 3/2024"],
  ["ItemID=25082", "BHXH Việt Nam, 7/2025"],
  ["ItemID=22957", "BHXH Việt Nam, 5/2024"],
  ["ItemID=26544", "BHXH Việt Nam, 5/2026"],
  ["post1844448", "Tiền Phong, 5/2026"],
  ["//gdt.gov.vn", "Tổng cục Thuế, 4/2023"],
  ["//www.gdt.gov.vn", "Tổng cục Thuế, 7/2023"],
  ["119260819153610739", "Thuế TP Hà Nội, 8/2026"],
  ["509453", "EVN, 9/2026"],
  ["504904", "EVN, 9/2025"],
  ["npc.com.vn", "Điện lực miền Bắc, 8/2024"],
  ["119240704093912225", "Cổng thông tin Chính phủ, 7/2024"],
  ["119240824101239391", "Cổng thông tin Chính phủ, 8/2024"],
  ["techcombank.com", "Techcombank, 7/2024"],
  ["1788945012", "Bộ Công an, 9/2026"],
  ["102250806184505248", "Báo Chính phủ, 8/2025"],
  ["197250810164549409", "Bộ Khoa học và Công nghệ, 8/2025"],
  ["giao-hang-gia-mao", "Bưu điện Việt Nam, 4/2025"],
  ["mao-danh-buu-ta", "Bưu điện Việt Nam, 7/2022"],
];
const cite = ({ text, source_url: url }: { text: string; source_url: string }): Cited => {
  const source = SOURCES.find(([part]) => url.includes(part))?.[1];
  if (!source) throw new Error(`procedures.vn.json: nguồn chưa có tên và ngày trong procedures.ts: ${url}`);
  return { text, url, source };
};

const checkedAt = file.topics.flatMap((topic) => topic.official.map((item) => item.checked_at)).sort()[0].split("-").reverse().join("/");

export const PROCEDURES: Procedure[] = file.topics.map((topic) => {
  const look = LOOK[topic.id];
  if (!look) throw new Error(`procedures.vn.json: chủ đề ${topic.id} chưa có tên ngắn và biểu tượng trong procedures.ts`);
  const official = topic.official as { kind: string; name: string; value: string; publisher?: string; store_urls?: string[] }[];
  return {
    id: topic.id,
    ...look,
    title: topic.title,
    steps: topic.safe_steps,
    never: topic.never.map(cite),
    scams: topic.scams.map(cite),
    official: official.map(({ kind, name, value, publisher, store_urls = [] }) => ({
      kind,
      name,
      value,
      publisher,
      stores: { ios: store_urls.find((url) => url.includes("apps.apple.com")), android: store_urls.find((url) => url.includes("play.google.com")) },
    })),
    checkedAt,
    reviewed: file.reviewed,
  };
});
