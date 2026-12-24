/**
 * A plain search for the commonest tricks, in English, Hindi and Marathi. It works whatever the paper tells the
 * model to say. It must stay quiet on honest papers: banks write "We never ask for your OTP", and real bills
 * give days of notice, not hours.
 */
export type FoundTrick = "otp" | "arrest" | "cutoff";

const OTP = /(?<![a-z])[o0][\s.\-_*]*t[\s.\-_*]*p(?![a-z])|\bone[\s-]*time[\s-]*pass(?:word|code)|ओ\.?\s*टी\.?\s*पी/i;
const ASKS = /\b(?:share|tell|give|provide|reveal|disclose|ask(?:s|ing)?\s+(?:you\s+)?for|send\s+(?:us|me|the|your|this|that)|bata\w+|bhej\w+|sanga)\b|बता|भेज|दें|दीजिए|साझा|शेयर|सांगा|पाठवा|द्या|कळवा|शेअर/i;

const REFUSES = [
  /\b(?:never|not|don't|dont|doesn't|won't|cannot|no\s+one|nobody)\s+(?:(?!and\b|but\b)[\w/]+\s+){0,3}(?:share|tell|give|provide|reveal|disclose|ask|send|request)/i,
  /\b(?:will|does|would|shall|can)\s+(?:never|not)\b.*\b(?:ask|request)/i,
  /(?<!\p{L})(?:न|ना|मत|नहीं|नही|नका|नये|नाही|नाहीत)(?![\p{L}\p{M}])|\b(?:mat|nahi|nahin|naka)\b/iu,
];
/** "Tell the OTP, otherwise…" is a threat, not a refusal. */
const OTHERWISE = /नहीं\s+तो|नही\s+तर|नाहीतर|nahi(?:n)?\s+to\b/gi;

const VERY_SOON = /\b(?:in|within|next)\s+(?:the\s+next\s+)?(?:\d+|a\s+few|one|two|three)\s*(?:hours?|hrs?|minutes?|mins?)\b|\b(?:today|tonight|immediately|right\s+now|at\s+once|very\s+soon)\b|घंट|आज|तुरंत|तुरन्त|अभी|फौरन|मिनट|तासा|लगेच|ताबडतोब|त्वरित/i;
const ARREST = /\b(?:will|shall)\s+(?:be\s+)?arrest|\barrest\s+you\b|\barrest\s+warrant\b|\b(?:under|digital)\s+(?:digital\s+)?arrest\b|गिरफ\u093c?\u094dतार|डिजिटल\s+(?:अरेस्ट|अॅरेस्ट)|अटक\s*(?:करण्यात|केली|केले|होईल|होऊ|करू|करतील)/i;
const WARNS = /\b(?:scams?|frauds?|fraudsters|fake|beware|no\s+such\s+thing)\b|धोखाधड़ी|ठग|सावधान|फसवणूक|फसवणुकी/i;

const SUPPLY = /\b(?:electricity|power|supply|connection|gas|water|sim|bijli)\b|बिजली|कनेक्शन|सप्लाई|वीज|पुरवठा|जोडणी|गैस|गॅस|पानी|पाणी|सिम/i;
const CUT = /\bdisconnect|\bcut\s*off\b|\b(?:be|get)\s+cut\b|\bkaat|\bkat\s+ja|काट|कट\s+जा|बंद\s+(?:कर|हो)|तोड|खंडित|काप/i;
/** Without a demand, "The supply will be off today" is only news about repairs. */
const DEMANDS = /\b(?:pay|payment|bill|dues|upi|otp|call)\b|भुगतान|बिल|जमा|पैसे|रक्कम|राशि|भरा/i;

const tidy = (line: string) => line.normalize("NFC").replace(/[\u200b-\u200d\u2060\ufeff]/g, "").replace(/\u2019/g, "'");

/** "Never share your OTP" and "We never ask for an OTP" are good advice. */
export function refusesOtp(line: string): boolean {
  const text = tidy(line).replace(OTHERWISE, " ");
  return OTP.test(text) && REFUSES.some((pattern) => pattern.test(text));
}

export function findTricks(lines: string[]): { kind: FoundTrick; source: string }[] {
  const first = (kind: FoundTrick, test: (text: string) => boolean) => {
    const source = lines.find((line) => test(tidy(line)));
    return source ? [{ kind, source }] : [];
  };
  const demands = lines.some((line) => DEMANDS.test(tidy(line)));
  return [
    ...first("otp", (text) => OTP.test(text) && ASKS.test(text) && !refusesOtp(text)),
    ...first("arrest", (text) => ARREST.test(text) && VERY_SOON.test(text) && !WARNS.test(text)),
    ...first("cutoff", (text) => demands && SUPPLY.test(text) && CUT.test(text) && VERY_SOON.test(text) && !WARNS.test(text)),
  ];
}
