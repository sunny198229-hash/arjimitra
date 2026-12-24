import type { LanguageCode } from "../config/languages";
import { sampleForm, type SampleForm } from "./forms";
import type { Letter } from "./letter";
import { SAMPLE_NOTICES } from "./samples";
import type { FormData, PaperData, SavedSession } from "./storage/session-store";

/** Made-up people with made-up work, so that anyone can see a used app in one tap. */
export const DEMO_PROFILES = {
  ramesh: { name: "Ramesh Patil", place: "Pune · मराठी", language: "mr-IN" },
  sunita: { name: "Sunita Devi", place: "Lucknow · हिन्दी", language: "hi-IN" },
  judge: { name: "Judge Fresh Sandbox", place: "English", language: "en-IN" },
} as const satisfies Record<string, { name: string; place: string; language: LanguageCode }>;

export type DemoProfile = keyof typeof DEMO_PROFILES;
export const DEMO_PROFILE_IDS = Object.keys(DEMO_PROFILES) as DemoProfile[];

export function isDemoProfile(value: unknown): value is DemoProfile {
  return typeof value === "string" && Object.hasOwn(DEMO_PROFILES, value);
}

const HOUR = 3_600_000;

export function demoSessions(profile: DemoProfile, now: number): SavedSession[] {
  if (profile === "ramesh") {
    return [
      { id: "demo-bank", title: "Savings Account Opening Form", language: "mr-IN", updatedAt: now - 60_000, data: form("bank", { name: "Ramesh Patil", parent: "Suresh Patil", dob: "14/08/1988", gender: "Male", mobile: "9000000001" }) },
      { id: "demo-scam", title: "Electricity Disconnection Notice", language: "mr-IN", updatedAt: now - 26 * HOUR, data: SCAM },
      {
        id: "demo-electricity",
        title: "New Domestic Electricity Connection",
        language: "mr-IN",
        updatedAt: now - 50 * HOUR,
        data: form("electricity", { name: "Ramesh Patil", spouse: "Suresh Patil", address: "Flat 4, Shanti Nagar, Sundarpur", landmark: "Near Ganesh Mandir", pin: "411038", mobile: "9000000001", phase: "Single Phase", load: "3", ownership: "Owner" }),
      },
    ];
  }
  if (profile === "sunita") {
    return [
      {
        id: "demo-letter",
        title: "Water Bill Dispute Letter",
        language: "hi-IN",
        updatedAt: now - 2 * 60_000,
        data: {
          mode: "letter",
          paper: [...SAMPLE_NOTICES["water-bill"]],
          said: [{ question: "", answer: "बिल बहुत ज़्यादा है, मीटर की जाँच करवानी है" }],
          officeLanguage: "en-IN",
          written: { letter: DISPUTE, office: DISPUTE, own: DISPUTE_HINDI },
        },
      },
      { id: "demo-water", title: "Water Bill and Notice of High Consumption", language: "hi-IN", updatedAt: now - 27 * HOUR, data: WATER },
    ];
  }
  return [];
}

function form(sample: SampleForm, values: Record<string, string>): FormData {
  const definition = sampleForm(sample);
  const filled = definition.fields.filter((f) => values[f.id]).map((f) => f.id);
  return { mode: "form", form: definition, sample, values, visited: filled, step: filled.length + 1 };
}

const scam = SAMPLE_NOTICES["scam-electricity"];
const SCAM: PaperData = {
  mode: "paper",
  lines: [...scam],
  partial: false,
  turns: [],
  explanation: {
    about: "हा कागद म्हणतो की तुमची वीज लवकरच तोडली जाईल. ते टाळण्यासाठी तो लगेच पैसे पाठवायला सांगतो.",
    sender: { text: "सुंदरपूर पॉवर सप्लाय असे लिहिले आहे", source: scam[1] },
    wants: [
      { text: "UPI ID वर ₹4,850 पाठवा", source: scam[4] },
      { text: "फोनवर आलेला OTP सांगा", source: scam[5] },
    ],
    lastDate: { text: "2 तासांत", source: scam[3] },
    amount: { text: "₹4,850", source: scam[4] },
    next: [],
    scam: [
      { kind: "upi", source: scam[4] },
      { kind: "otp", source: scam[5] },
    ],
  },
};

const water = SAMPLE_NOTICES["water-bill"];
const WATER: PaperData = {
  mode: "paper",
  lines: [...water],
  partial: false,
  turns: [],
  explanation: {
    about: "यह पानी का बिल है। इसमें लिखा है कि इस बार पानी का इस्तेमाल पहले से बहुत ज़्यादा दर्ज हुआ है।",
    sender: { text: "सुंदरपुर नगर निगम का जल आपूर्ति विभाग", source: water[15] },
    wants: [
      { text: "अगर बिल गलत लगे तो 6 जनवरी 2027 तक लिखित आपत्ति भेजें", source: water[12] },
      { text: "आपत्ति में उपभोक्ता संख्या लिखें और पिछले बिल की कॉपी लगाएँ", source: water[13] },
    ],
    lastDate: { text: "6 जनवरी 2027", source: water[12] },
    amount: { text: "₹4,200", source: water[10] },
    next: ["पिछला बिल निकालकर इस बिल से मिलाएँ।", "अगर बिल गलत लगे तो जल आपूर्ति विभाग को पत्र लिखें।"],
    scam: [],
  },
};

const DISPUTE: Letter = {
  kind: "reply",
  date: "24 December 2026",
  to: ["The Executive Engineer", "Water Supply Department", "Sundarpur Municipal Corporation, District Pune"],
  subject: "Objection to water bill, Notice No: SMC/WS/2026/1187",
  greeting: "Respected Sir/Madam,",
  body: [
    "I have received the water bill with Notice No: SMC/WS/2026/1187 dated 22 December 2026 for Rs. 4,200. My consumer reference number is WS-DEMO-20417.",
    "My previous bill was Rs. 380. This bill is much higher, and I do not agree with it.",
    "I request you to have the water meter checked and to correct the bill.",
  ],
  closing: "Yours faithfully,",
  sender: ["Sunita Devi", "14 Gandhi Chowk, Sundarpur, District Pune"],
};

const DISPUTE_HINDI: Letter = {
  ...DISPUTE,
  date: "24 दिसंबर 2026",
  to: ["कार्यकारी अभियंता", "जल आपूर्ति विभाग", "सुंदरपुर नगर निगम, ज़िला पुणे"],
  subject: "पानी के बिल पर आपत्ति, नोटिस संख्या: SMC/WS/2026/1187",
  greeting: "आदरणीय महोदय/महोदया,",
  body: [
    "मुझे 22 दिसंबर 2026 का ₹4,200 का पानी का बिल मिला है, जिसकी नोटिस संख्या SMC/WS/2026/1187 है। मेरी उपभोक्ता संख्या WS-DEMO-20417 है।",
    "मेरा पिछला बिल ₹380 था। यह बिल बहुत ज़्यादा है और मैं इससे सहमत नहीं हूँ।",
    "आपसे अनुरोध है कि पानी के मीटर की जाँच करवाएँ और बिल को ठीक करें।",
  ],
  closing: "भवदीय,",
  sender: ["सुनीता देवी", "14 गांधी चौक, सुंदरपुर, ज़िला पुणे"],
};
