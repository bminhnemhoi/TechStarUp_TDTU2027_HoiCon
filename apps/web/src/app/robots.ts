import type { MetadataRoute } from "next";

const site = process.env.SAFEPAUSE_SITE_URL ?? "http://localhost:3100";

// Không liệt kê /admin hay /x ở đây (robots.txt ai cũng đọc được): chúng đã có tiêu đề X-Robots-Tag: noindex.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${site}/sitemap.xml` };
}
