"use client";

import { num, type DataSources } from "@/lib/sp/admin";
import { Await, Bar, PageHead, Time, useGet } from "./kit";

export function DataSourcesScreen() {
  const state = useGet<DataSources>("/admin/data-sources");
  return (
    <>
      <PageHead title="Nguồn dữ liệu">Tên miền lừa đảo mà mỗi lượt kiểm đem ra so. Số lớn cho biết kho rộng tới đâu, không nói máy bắt đúng bao nhiêu.</PageHead>
      <Await state={state}>
        {(data) => {
          const sources = [...data.threat_sources].sort((a, b) => b.active - a.active);
          const largest = sources[0]?.active ?? 0;
          return (
            <>
              {sources.length === 0 ? (
                <p className="max-w-2xl">
                  Kho tên miền đang trống nên lượt kiểm chỉ dùng luật. Nạp bằng lệnh <code>hoicon.ops.threat_domains</code> trên máy chủ.
                </p>
              ) : (
                <table className="sp-table" data-dense>
                  <thead>
                    <tr>
                      <th scope="col">Nguồn</th>
                      <th scope="col" className="w-1/3">
                        So với nguồn lớn nhất
                      </th>
                      <th scope="col">Đang dùng</th>
                      <th scope="col">Đã gỡ</th>
                      <th scope="col">Cập nhật</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sources.map((source) => (
                      <tr key={source.source}>
                        <th scope="row">
                          {source.url ? (
                            <a className="sp-link" href={source.url} target="_blank" rel="noopener noreferrer">
                              {source.name}
                            </a>
                          ) : (
                            source.name
                          )}
                        </th>
                        <td className="max-md:!py-2 md:!pt-3.5">
                          <Bar share={largest ? source.active / largest : 0} color="var(--color-sp-navy)" />
                        </td>
                        <td data-label="Đang dùng" className="sp-num font-semibold">
                          {num(source.active)}
                        </td>
                        <td data-label="Đã gỡ" className="sp-num">
                          {num(source.inactive)}
                        </td>
                        <td data-label="Cập nhật">
                          <Time iso={source.updated_at} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <h2 className="mt-12 text-sp-h4">Sổ trang chính thức</h2>
              <p className="mt-2 max-w-2xl">
                <strong className="font-semibold">{num(data.official.count)}</strong> tên miền của ngân hàng, ví, cơ quan nhà nước và dịch vụ lớn. Chỉ khớp sổ này thì máy mới nói “Khớp địa chỉ chính thức”. Soát lần cuối: <Time iso={data.official.checked_at} none="chưa soát" />.
              </p>
            </>
          );
        }}
      </Await>
    </>
  );
}
