import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "免费在线图片压缩工具 - 支持JPG/PNG/WebP/AVIF多格式压缩",
    template: "%s | 压缩图片",
  },
  description:
    "免费在线图片压缩工具，支持JPG、PNG、WebP、AVIF、GIF、HEIC、TIFF等多种格式压缩。纯浏览器端处理，保护隐私，支持批量压缩、目标大小压缩、自定义质量，PC和移动端完美适配。",
  keywords: [
    "图片压缩",
    "在线压缩图片",
    "免费图片压缩",
    "JPG压缩",
    "PNG压缩",
    "WebP转换",
    "图片格式转换",
    "批量压缩图片",
    "压缩到指定大小",
    "image compressor",
    "compress images online",
  ],
  openGraph: {
    title: "免费在线图片压缩工具 - 多格式支持，隐私安全",
    description:
      "支持JPG、PNG、WebP、AVIF、GIF、HEIC、TIFF等格式压缩，纯浏览器端处理，保护您的隐私。",
    type: "website",
    locale: "zh_CN",
    siteName: "压缩图片",
  },
  twitter: {
    card: "summary_large_image",
    title: "免费在线图片压缩工具",
    description: "多格式支持，纯前端处理，隐私安全，批量压缩。",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        {children}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebApplication",
              name: "压缩图片 - 免费在线图片压缩工具",
              description:
                "免费在线图片压缩工具，支持JPG、PNG、WebP、AVIF、GIF、HEIC、TIFF等多种格式压缩，纯浏览器端处理。",
              applicationCategory: "MultimediaApplication",
              operatingSystem: "Any",
              offers: {
                "@type": "Offer",
                price: "0",
                priceCurrency: "CNY",
              },
              featureList: [
                "多格式图片压缩",
                "批量处理",
                "目标大小压缩",
                "自定义质量",
                "格式转换",
                "隐私安全",
              ],
            }),
          }}
        />
      </body>
    </html>
  );
}
