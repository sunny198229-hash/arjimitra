export type PhotoProblem = "blurry" | "dark" | "cut_off" | "small";

/** Photos are checked at this size, so the limits below mean the same for every camera. */
export const CHECK_SIZE = 1000;

/**
 * Looks for problems that make a paper hard to read. `gray` has one 0-255 value per pixel.
 * These are quick estimates, so the app only warns and never refuses a photo.
 */
export function checkPhoto(gray: Uint8Array, width: number, height: number, originalLongSide: number): PhotoProblem | null {
  if (originalLongSide < 700) return "small";
  if (brightness(gray) < 70) return "dark";
  // Measured on sample papers: clear ones score about 0.8, hard-to-read ones 0.36 or less.
  if (sharpness(gray, width, height) < 0.42) return "blurry";
  if (inkAtEdge(gray, width, height)) return "cut_off";
  return null;
}

function brightness(gray: Uint8Array): number {
  // The paper is the bright part, so a dark table around it does not matter.
  const sorted = gray.slice().sort();
  return sorted[Math.floor(sorted.length * 0.8)]!;
}

/** How abrupt the strongest edges are. Print has hard edges; blur spreads them over many pixels. */
export function sharpness(gray: Uint8Array, width: number, height: number): number {
  let steps = 0;
  let curves = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const slope = Math.abs(gray[i + 1]! - gray[i - 1]!) + Math.abs(gray[i + width]! - gray[i - width]!);
      if (slope < 24) continue;
      steps += slope;
      curves += Math.abs(4 * gray[i]! - gray[i - 1]! - gray[i + 1]! - gray[i - width]! - gray[i + width]!);
    }
  }
  return steps === 0 ? 0 : curves / steps;
}

/** True when dark marks on a light background run into the edge of the photo. */
function inkAtEdge(gray: Uint8Array, width: number, height: number): boolean {
  const depth = 4;
  const sides = [
    { length: width, at: (n: number, d: number) => d * width + n },
    { length: width, at: (n: number, d: number) => (height - 1 - d) * width + n },
    { length: height, at: (n: number, d: number) => n * width + d },
    { length: height, at: (n: number, d: number) => n * width + (width - 1 - d) },
  ];
  return sides.some(({ length, at }) => {
    const strip: number[] = [];
    for (let n = 0; n < length; n++) {
      let darkest = 255;
      for (let d = 0; d < depth; d++) darkest = Math.min(darkest, gray[at(n, d)]!);
      strip.push(darkest);
    }
    const background = [...strip].sort((a, b) => a - b)[Math.floor(length * 0.7)]!;
    if (background < 140) return false; // Not paper at this edge.
    let marks = 0;
    for (let n = 1; n < length; n++) if (strip[n]! < background - 70 && strip[n - 1]! >= background - 70) marks++;
    return marks >= 6;
  });
}
