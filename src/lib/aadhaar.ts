/** Digits may be in any script the app supports, so everything here matches \p{Nd}. */
const GROUPED = /(?<![\p{Nd}])(?<!\p{Nd}[ -])\p{Nd}{4}([ -])\p{Nd}{4}\1(\p{Nd}{4})(?![ -]?\p{Nd})/gu;
const TOGETHER = /(?<!\p{Nd})\p{Nd}{8}(\p{Nd}{4})(?!\p{Nd})/gu;
const AADHAAR_WORD = /aadha?ar|uidai|आधार|আধার|আধাৰ|ஆதார்|ఆధార్|ಆಧಾರ್|ആധാർ|આધાર|ਆਧਾਰ|ଆଧାର|آدھار/iu;
const OTHER_NUMBER_WORD = /consumer|customer|account|receipt|reference|application|उपभोक्ता|ग्राहक|खाता/iu;

/** Hides all but the last four digits of Aadhaar numbers. */
export function maskAadhaar(text: string): string {
  return text
    .replace(GROUPED, (_all, separator: string, last: string) => `XXXX${separator}XXXX${separator}${last}`)
    .replace(TOGETHER, (all: string, last: string) => (looksLikeAadhaar(all, text) ? `XXXXXXXX${last}` : all));
}

// Bills also carry 12-digit numbers, and people need those to write a reply.
function looksLikeAadhaar(number: string, context: string): boolean {
  if (AADHAAR_WORD.test(context)) return true;
  if (OTHER_NUMBER_WORD.test(context)) return false;
  return passesChecksum(toAsciiDigits(number));
}

const ZEROS = [0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66];

export function toAsciiDigits(text: string): string {
  return text.replace(/\p{Nd}/gu, (char) => {
    const code = char.codePointAt(0)!;
    const zero = ZEROS.find((z) => code >= z && code <= z + 9);
    return zero === undefined ? char : String(code - zero);
  });
}

/** Aadhaar numbers never start with 0 or 1, and end in a Verhoeff check digit. */
function passesChecksum(digits: string): boolean {
  if (!/^[2-9]\d{11}$/.test(digits)) return false;
  let check = 0;
  for (let i = 0; i < 12; i++) check = multiply(check, permute(i % 8, Number(digits[11 - i])));
  return check === 0;
}

function multiply(a: number, b: number): number {
  if (a < 5) return b < 5 ? (a + b) % 5 : 5 + ((a + b) % 5);
  return b < 5 ? 5 + ((a - b) % 5) : (a - b + 5) % 5;
}

function permute(times: number, digit: number): number {
  for (let i = 0; i < times; i++) digit = [1, 5, 7, 6, 2, 8, 3, 0, 9, 4][digit]!;
  return digit;
}
