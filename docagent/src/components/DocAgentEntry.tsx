"use client";

import { useSearchParams } from "next/navigation";
import { DocAgentStudio } from "./DocAgentStudio";
import { DocAgentWidget } from "./DocAgentWidget";

export function DocAgentEntry() {
  const searchParams = useSearchParams();
  const isEmbed = searchParams.get("embed") === "1";

  return isEmbed ? <DocAgentWidget /> : <DocAgentStudio />;
}
