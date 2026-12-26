import type { Metadata } from "next";
import { Inter, VT323 } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-inter",
});

// Pixel font for brand, tabs, badges and numbers (has Vietnamese glyphs).
const pixel = VT323({ subsets: ["latin", "vietnamese"], weight: "400", display: "swap", variable: "--font-pixel" });

export const metadata: Metadata = { title: "Xếp điểm rèn luyện" };

const THEME_SCRIPT =
  "try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${inter.variable} ${pixel.variable}`} suppressHydrationWarning>
      <head>
        {/* Apply the saved or system theme before paint, so dark mode does not flash white. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col bg-[#fff8ed] text-gray-900">
        <div className="flex-1">{children}</div>
        <footer className="border-t border-[#eee6d9] bg-[#fff8ed] p-4 text-center text-sm text-gray-600">
          Công cụ của sinh viên, không phải hệ thống chính thức của nhà trường.
        </footer>
      </body>
    </html>
  );
}
