import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = { title: "Xếp điểm rèn luyện" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={inter.variable}>
      <body className="flex min-h-screen flex-col bg-[#fff8ed] text-gray-900">
        <div className="flex-1">{children}</div>
        <footer className="border-t border-[#eee6d9] bg-[#fff8ed] p-4 text-center text-sm text-gray-600">
          Công cụ của sinh viên, không phải hệ thống chính thức của nhà trường.
        </footer>
      </body>
    </html>
  );
}
