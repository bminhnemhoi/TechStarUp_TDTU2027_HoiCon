// Sổ tay xử lý cuộc gọi, ghép sẵn lúc build với danh bạ ngân hàng và trang chính thức (spec 061, T6). CHỈ import từ trang
// tĩnh (server component): trang nhận đúng phần cần hiện, không kéo cả ba tệp dữ liệu xuống máy người dùng.
import banksFile from "../../../../../data/safepause/banks.vn.json";
import playbook from "../../../../../data/safepause/call_playbook.vn.json";
import domainsFile from "../../../../../data/safepause/official_domains.vn.json";

export type Channel = { label: string; href?: string; /** Cho chọn ngân hàng của mình. */ banks?: true };
export type Caller = { id: string; name: string; steps: string[]; channels: Channel[] };
export type BankPhone = { name: string; phone: string };

function channel(ref: string): Channel {
  const [kind, id] = ref.split(":");
  if (kind === "banks") return { label: "Ngân hàng của bác", banks: true };
  if (kind === "agencies") {
    const agency = banksFile.agencies.find((item) => item.id === id);
    if (agency) return { label: agency.name, ...(agency.channel === "phone" && agency.contact ? { href: `tel:${agency.contact}` } : {}) };
  }
  if (kind === "domains") {
    const site = domainsFile.domains.find((item) => item.domain === id);
    if (site) return { label: `${site.org}, ${site.domain}`, href: `https://${site.domain}` };
  }
  throw new Error(`call_playbook.vn.json: không tìm thấy kênh ${ref}`); // hỏng lúc build, không hỏng trên máy người dùng
}

export const CALLERS: Caller[] = playbook.kich_ban.map((item) => ({ id: item.id, name: item.ten, steps: item.viec_lam_ngay, channels: item.kenh_goi_lai.map(channel) }));

// iPhone không gọi được liên kết có dấu *: lấy số phụ, không có thì bỏ qua (trang vẫn nhắc số in sau thẻ).
export const BANK_PHONES: BankPhone[] = banksFile.banks
  .flatMap((bank) => {
    const phone = [bank.hotline, bank.hotline_alt].find((number) => number && !number.startsWith("*"));
    return phone ? [{ name: bank.short, phone }] : [];
  })
  .toSorted((a, b) => a.name.localeCompare(b.name, "vi"));
