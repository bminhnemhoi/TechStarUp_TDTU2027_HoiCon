import type { MetadataRoute } from "next";

const site = process.env.SAFEPAUSE_SITE_URL ?? "http://localhost:3100";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/tim-hieu", "/cai-dat", "/gia", "/to-chuc", "/quyen-rieng-tu", "/dang-ky"].map((path) => ({ url: site + path }));
}
