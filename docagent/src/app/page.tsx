import { Suspense } from "react";
import { DocAgentEntry } from "@/components/DocAgentEntry";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-neutral-500">
          Chargement de DocAgent…
        </div>
      }
    >
      <DocAgentEntry />
    </Suspense>
  );
}
