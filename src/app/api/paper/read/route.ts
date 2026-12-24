import { z } from "zod";
import { apiRoute } from "@/lib/api-route";
import { AppError } from "@/lib/errors";
import { MAX_PAPER_BYTES } from "@/lib/limits";
import { startReading } from "@/lib/sarvam/documents";

export const maxDuration = 60;

export const POST = apiRoute(async (request) => {
  if (Number(request.headers.get("content-length")) > MAX_PAPER_BYTES + 10_000) throw new AppError("paper_too_large");
  const file = z.instanceof(Blob).parse((await request.formData()).get("file"));
  if (file.size > MAX_PAPER_BYTES) throw new AppError("paper_too_large");
  return { jobId: await startReading(file) };
}, 6);
