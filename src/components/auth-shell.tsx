import Image from "next/image";
import type { ReactNode } from "react";
import { Logo } from "./logo";

export function AuthShell({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <main id="main" className="shell grid gap-10 py-5 lg:min-h-[max(44rem,100vh)] lg:grid-cols-2">
      <div className="flex flex-col">
        <Logo />
        <div className="m-auto w-full max-w-md py-10">
          <h1 className="text-3xl">{title}</h1>
          {intro && <div className="mt-2 leading-7 text-mute">{intro}</div>}
          <div className="mt-7">{children}</div>
        </div>
      </div>
      <div className="relative hidden overflow-hidden rounded-3xl lg:block">
        <Image src="/home.webp" alt="" fill sizes="50vw" className="object-cover" />
      </div>
    </main>
  );
}
