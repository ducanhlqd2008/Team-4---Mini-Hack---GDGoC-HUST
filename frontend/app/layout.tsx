import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Xếp điểm rèn luyện" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi">
      <body className="flex min-h-screen flex-col bg-white text-gray-900">
        <div className="flex-1">{children}</div>
        <footer className="p-4 text-center text-sm text-gray-600">
          Công cụ của sinh viên, không phải hệ thống chính thức của nhà trường.
        </footer>
      </body>
    </html>
  );
}
