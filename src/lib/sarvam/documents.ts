import "server-only";
import { randomUUID } from "node:crypto";
import { AppError } from "../errors";
import { pagesToLines } from "../paper";
import { callSarvam, sarvam } from "./call";

export type ReadingStatus = { state: "reading" | "done"; pagesRead: number; pagesTotal: number };

const FILE_TYPES = [
  { start: [0x25, 0x50, 0x44, 0x46], contentType: "application/pdf", filename: "paper.pdf" },
  { start: [0xff, 0xd8, 0xff], contentType: "image/jpeg", filename: "paper.jpg" },
  { start: [0x89, 0x50, 0x4e, 0x47], contentType: "image/png", filename: "paper.png" },
];

/** Starts reading a paper and returns the job ID. The file is passed on, never stored here. */
export async function startReading(file: Blob): Promise<string> {
  const data = Buffer.from(await file.arrayBuffer());
  // Check the contents, not the name. The user's own file name is not sent.
  const type = FILE_TYPES.find(({ start }) => start.every((byte, i) => data[i] === byte));
  if (!type) throw new AppError("paper_type");
  const idempotencyKey = randomUUID();
  const job = await callSarvam("parse", 45, (options) =>
    sarvam().docAi.parse(
      {
        "Idempotency-Key": idempotencyKey,
        file: [{ data, filename: type.filename, contentType: type.contentType }],
        // `language` is left out: users often cannot name it, and Indic OCR also read English in our tests.
        model: "sarvam-vision-v1",
        output_format: "md",
        auto_orient: true,
      },
      options,
    ),
  );
  return job.job_id;
}

export async function readingStatus(jobId: string): Promise<ReadingStatus> {
  const { status, usage } = await callSarvam("parse-status", 15, (options) => sarvam().docAi.getStatus(jobId, {}, options));
  if (status === "failed" || status === "rejected") throw new AppError("paper_unreadable");
  return {
    state: status === "completed" || status === "partially_completed" ? "done" : "reading",
    pagesRead: usage?.pages_processed ?? 0,
    pagesTotal: usage?.pages_total ?? 0,
  };
}

/** The paper's text as numbered lines. `partial` is true when some pages could not be read. */
export async function readLines(jobId: string): Promise<{ lines: string[]; partial: boolean }> {
  const results = await callSarvam("parse-results", 30, (options) => sarvam().docAi.getResults(jobId, {}, options));
  if (results.type !== "digitise") throw new AppError("service");
  const lines = pagesToLines(results.documents.flatMap((d) => d.pages ?? []));
  if (lines.join("").length < 15) throw new AppError("paper_unreadable");
  return { lines, partial: results.status === "partially_completed" || results.documents.some((d) => d.partial) };
}
