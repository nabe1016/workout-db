import type { Metadata } from "next";
import "./globals.css";
import { QueryProvider } from "@/providers/QueryProvider";
import { AppHeader } from "@/components/layout/AppHeader";
import { BottomNav } from "@/components/layout/BottomNav";
import { SideNav } from "@/components/layout/SideNav";

export const metadata: Metadata = {
  title: "Workout DB",
  description: "トレーニング記録",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <QueryProvider>
          <div className="min-h-screen flex flex-col lg:flex-row">
            <SideNav />
            <div className="flex-1 flex flex-col min-h-screen">
              <AppHeader />
              <main className="flex-1 pb-20 lg:pb-0 px-4 max-w-3xl mx-auto w-full py-4">
                {children}
              </main>
            </div>
          </div>
          <BottomNav />
        </QueryProvider>
      </body>
    </html>
  );
}
