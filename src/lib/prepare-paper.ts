import { AppError } from "./errors";
import { MAX_PAPER_BYTES } from "./limits";
import { checkPhoto, CHECK_SIZE, type PhotoProblem } from "./photo-quality";

export type PreparedPaper = { file: Blob; preview: string | null; name: string; problem: PhotoProblem | null };

const MAX_SIDE = 2200;
// For slow connections. Small print can suffer, so this is only used when someone asks to save data.
const SAVER_SIDE = 1024;
const SAVER_BYTES = 280 * 1024;

/** Shrinks a photo for slow connections and checks it. Redrawing also removes the location saved by the camera. */
export async function preparePaper(file: File, saveData = false): Promise<PreparedPaper> {
  if (file.type === "application/pdf") {
    if (file.size > MAX_PAPER_BYTES) throw new AppError("paper_too_large");
    return { file, preview: null, name: file.name, problem: null };
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new AppError("paper_type");
  });
  const longSide = Math.max(bitmap.width, bitmap.height);
  const photo = draw(bitmap, Math.min(1, (saveData ? SAVER_SIDE : MAX_SIDE) / longSide));
  const small = draw(bitmap, Math.min(1, CHECK_SIZE / longSide));
  bitmap.close();
  const encode = (quality: number) => new Promise<Blob | null>((resolve) => photo.toBlob(resolve, "image/jpeg", quality));
  let jpeg = await encode(0.85);
  for (let quality = 0.7; saveData && jpeg && jpeg.size > SAVER_BYTES && quality >= 0.3; quality -= 0.1) jpeg = await encode(quality);
  if (!jpeg) throw new AppError("paper_type");
  if (jpeg.size > MAX_PAPER_BYTES) throw new AppError("paper_too_large");
  return {
    file: jpeg,
    preview: URL.createObjectURL(jpeg),
    name: file.name,
    problem: checkPhoto(toGray(small), small.width, small.height, longSide),
  };
}

function draw(image: ImageBitmap, scale: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d")!;
  // Transparent parts of a PNG would turn black in a JPEG.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function toGray(canvas: HTMLCanvasElement): Uint8Array {
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
  const gray = new Uint8Array(data.length / 4);
  for (let i = 0; i < gray.length; i++) gray[i] = data[i * 4]! * 0.3 + data[i * 4 + 1]! * 0.59 + data[i * 4 + 2]! * 0.11;
  return gray;
}
