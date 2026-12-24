import { z } from "zod";
import { apiRoute } from "@/lib/api-route";
import { readingStatus } from "@/lib/sarvam/documents";

const Body = z.object({ jobId: z.uuid() });

// The browser asks every three seconds.
export const POST = apiRoute(async (request) => readingStatus(Body.parse(await request.json()).jobId), 60);
