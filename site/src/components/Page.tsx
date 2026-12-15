import { useEffect, type ReactNode } from "react";
import { Footer } from "./Footer";
import { Nav } from "./Nav";

export function Page({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = title;
  }, [title]);

  return (
    <div className="bg-dark">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[900] focus:rounded-md focus:bg-white focus:px-4 focus:py-3">
        Skip to content
      </a>
      <Nav />
      <div className="relative z-10 rounded-b-[24px] bg-page pb-24 lg:rounded-b-[40px] lg:pb-32">
        <main id="main">{children}</main>
      </div>
      <Footer />
    </div>
  );
}
