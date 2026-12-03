import { Suspense } from "react";
import { DocAgentStudio } from "@/components/DocAgentStudio";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-zinc-600">
          Chargement de l&apos;atelier DocAgent…
        </div>
      }
    >
      <DocAgentStudio />
    </Suspense>
  );
}
