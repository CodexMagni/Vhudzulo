import { handler } from "@/server/http/handler";
import { getReviewQueue } from "@/server/services/moderation";

export const GET = handler(async ({ actor }) => getReviewQueue(actor));
