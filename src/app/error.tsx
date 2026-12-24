"use client";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="mx-auto max-w-md px-5 py-28 text-center">
      <h1 className="text-3xl">Something went wrong</h1>
      <p className="mt-3 text-mute">Nothing you saved has been lost. Try again in a moment.</p>
      <Button onClick={reset} className="mt-7">Try again</Button>
    </main>
  );
}
