import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/client";
import { functions } from "@/lib/inngest/functions";

// Long-running steps (research with web search, Opus writing) need headroom.
export const maxDuration = 300;

export const { GET, POST, PUT } = serve({ client: inngest, functions });
