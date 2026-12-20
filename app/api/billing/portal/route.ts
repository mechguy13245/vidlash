import { billingHandlers } from "@/lib/billing/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = billingHandlers.portal.POST;
export const DELETE = billingHandlers.portal.DELETE;
