import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/menu",
          "/about",
          "/contact",
          "/privacy-policy",
          "/terms-and-conditions",
          "/cancellation-refund-policy",
          "/delivery-policy",
        ],
        disallow: ["/admin", "/admin/", "/kitchen", "/kitchen/", "/api", "/api/", "/cart", "/checkout", "/track", "/order-confirmed"],
      },
    ],
    sitemap: "https://404cafe.ugenix.in/sitemap.xml",
  };
}
