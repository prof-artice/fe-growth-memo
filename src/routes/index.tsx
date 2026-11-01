import { createFileRoute } from "@tanstack/react-router";
import { GrowthMemo } from "@/components/growth-memo";

export const Route = createFileRoute("/")({ component: GrowthMemo });
