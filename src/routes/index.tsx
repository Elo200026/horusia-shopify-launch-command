import { createFileRoute } from "@tanstack/react-router";
import { HorusiaApp } from "@/components/horusia-app";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HORUSIA | خطة الانتقال إلى Shopify" },
      { name: "description", content: "لوحة إدارة خطة انتقال وإطلاق متجر HORUSIA إلى Shopify." },
      { property: "og:title", content: "HORUSIA | خطة الانتقال إلى Shopify" },
      { property: "og:description", content: "لوحة إدارة المراحل والمهام والاعتمادات ومسارات الأتمتة لمتجر HORUSIA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HorusiaApp,
});
