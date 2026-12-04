import { Suspense } from "react";
import { DocAgentEntry } from "@/components/DocAgentEntry";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#faf8f4] font-serif text-lg italic text-[#555555]">
          Chargement de DocAgent…
        </div>
      }
    >
      <DocAgentEntry />
    </Suspense>
  );
}
