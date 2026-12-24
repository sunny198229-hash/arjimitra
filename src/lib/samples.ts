/**
 * Made-up papers anyone can try without a file of their own. Every name, office and number is invented.
 * Only the photo step is skipped: the text goes through the same reading, checks and scam search as a real paper.
 */
export const SAMPLE_NOTICES = {
  "scam-electricity": [
    "URGENT: ELECTRICITY DISCONNECTION NOTICE",
    "Sundarpur Power Supply - Final Warning",
    "Date: 24 December 2026",
    "Dear Customer, your electricity connection will be disconnected in 2 hours because last month's bill was not updated.",
    "To stop the disconnection, send Rs. 4,850 immediately to the UPI ID discom.urgent99@okaxis.",
    "After payment, tell our officer the 6-digit verification OTP that you receive on your phone.",
    "Do not visit the electricity office. This work is done only on the phone.",
    "Officer in charge, Disconnection Department",
  ],
  "water-bill": [
    "Sundarpur Municipal Corporation, District Pune, Maharashtra",
    "Water Supply Department",
    "WATER BILL AND NOTICE OF HIGH CONSUMPTION",
    "Notice No: SMC/WS/2026/1187",
    "Date: 22 December 2026",
    "Consumer Name: Sunita Devi",
    "Consumer Reference No: WS-DEMO-20417",
    "Address: 14 Gandhi Chowk, Sundarpur, District Pune",
    "Billing period: October 2026 to November 2026",
    "Previous bill: Rs. 380",
    "Amount of this bill: Rs. 4,200",
    "The recorded use of water in this period is much higher than in your earlier bills.",
    "If you do not agree with this bill, send a written objection to the Water Supply Department within 15 days, on or before 6 January 2027.",
    "Write your consumer reference number in the objection and attach a copy of your previous bill.",
    "If no objection is received by this date, the full amount of Rs. 4,200 must be paid.",
    "Executive Engineer, Water Supply Department",
  ],
  "bank-kyc": [
    "Sundarpur Gramin Sahakari Bank",
    "Gandhi Chowk Branch",
    "Date: 21 December 2026",
    "Subject: Your savings account is dormant - Re-KYC needed",
    "Reference No: DEMO-KYC-5521",
    "Dear Customer, there has been no transaction in your savings account for more than 24 months, so it is now dormant.",
    "To use the account again, visit your home branch with one proof of identity, one proof of address and a recent photograph.",
    "Please complete this work on or before 31 January 2027. There is no charge for it.",
    "The branch is open from Monday to Friday, 10:00 AM to 4:00 PM.",
    "The bank never asks for your OTP, PIN or password. Never share them with anyone.",
    "Branch Manager",
  ],
} as const satisfies Record<string, readonly string[]>;

/** The name of each sample in the saved work */
export const SAMPLE_TITLES: Record<SampleNotice, string> = {
  "scam-electricity": "Electricity Disconnection Notice",
  "water-bill": "Water Bill and Notice of High Consumption",
  "bank-kyc": "Bank Re-KYC Letter",
};

export type SampleNotice = keyof typeof SAMPLE_NOTICES;
export const SAMPLE_NOTICE_IDS = Object.keys(SAMPLE_NOTICES) as [SampleNotice, ...SampleNotice[]];

export function isSampleNotice(value: unknown): value is SampleNotice {
  return typeof value === "string" && Object.hasOwn(SAMPLE_NOTICES, value);
}
