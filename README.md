Non-English-speaking Indian households and first-time smartphone users struggle to read English official notices, spot scam demands, fill paper forms, and write formal replies—which costs them tout fees, missed deadlines, rejected applications, and scam losses.

**Live app: https://arjimitra.vercel.app** (opens at once, no login)

# ArjiMitra

ArjiMitra is a voice-first web app for paperwork. Take a photo of a paper and hear what it says in your own language. Fill in a form by answering one question at a time. Say what you want to answer, and get a proper letter for the office.

It works in English, Hinglish, Hindi, Marathi, Bengali, Telugu, Tamil, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese and Urdu. People can mix English into any of them, in either script: "majha water bill jast alay" and "माझा water bill जास्त आलाय" both work.

ArjiMitra is not a government service. It never sends anything for you and never asks for an OTP, PIN or password from a bank or office.

## Try it in two minutes

No login and no paper of your own are needed. **Please do not use real Aadhaar numbers, bank details or OTPs.**

**Six samples on the home screen**

| Sample | What to look for |
| --- | --- |
| Open a savings account (form, 10 details) | Give a wrong PIN code, or skip a detail |
| Apply for a scholarship (form, 10 details) | Answers land on the paper form as you confirm them |
| New electricity connection (form, 9 details) | Download the PDF, or write a cover letter |
| Fake electricity notice | The scam warning quotes the exact lines, and no reply is offered |
| Water bill that is too high | Ask a question, then write a dispute letter |
| Bank letter about KYC | A normal letter: no false scam warning |

**Three demo profiles**, under "Demo profiles" or at `/login`

| Profile | What is in it |
| --- | --- |
| Ramesh Patil (Marathi) | A filled electricity form, a bank form stopped at 5 of 10, and a flagged scam notice |
| Sunita Devi (Hindi) | An explained water bill and a dispute letter in two languages |
| Judge Fresh Sandbox (English) | Nothing, so you can start clean |

**Eight files to upload**, in `demo-uploads/`

To test reading a real file, use "Choose a photo or PDF". The same files can be downloaded from the bottom of the upload card in the app.

| File | Where to upload it |
| --- | --- |
| `01_bank_savings_account_form.pdf` | Fill a form |
| `02_electricity_new_connection_form.pdf` | Fill a form |
| `03_post_matric_scholarship_form.pdf` | Fill a form |
| `04_rti_application_form.pdf` | Fill a form |
| `05_domicile_income_certificate_form.pdf` | Fill a form |
| `06_ration_card_modification_form.jpg` | Fill a form (looks like a phone photo) |
| `07_municipal_water_bill_notice.jpg` | Understand a paper, then write a reply |
| `08_fake_disconnection_scam_notice.jpg` | Understand a paper: the scam warning appears |

All eight are made up. `node scripts/generate-demo-uploads.ts` makes them again.

## What it does

**Understand a paper**
- Explains a photo or PDF: who sent it, what they want, the last date and the amount.
- Shows the line each date and amount came from. If the paper does not say, the app says so.
- Answers questions about the paper.
- Warns about signs of a scam: a request for an OTP, a payment to a personal UPI ID, a threat of arrest, or a threat to cut the supply within hours.
- Carries the details over to a letter, and shows which ones.

**Fill in a form**
- Asks for one detail at a time, by voice or typing, and asks "Is this correct?" before writing it down.
- Checks dates, PIN codes, mobile numbers and email addresses in code, not with AI.
- Never shows a form as filled while a needed detail is missing.
- At the end, counts every needed detail that is still empty, for example "8 / 9 — 1 pending", with a button that leads to the next one.
- Refuses code and web markup in answers. Takes only the name from "majha naav Ramesh Patil aahe".
- Reads a photo of your own blank form too. Aadhaar, account and card numbers are never asked for. They are listed for you to write by hand.
- Gives a PDF, a text file, a WhatsApp message or a cover letter.

**Write a letter**
- Writes complaints, requests, replies to notices, leave letters, bank letters and RTI applications.
- Asks only for missing facts, never more than five. Anything it does not know stays a blank such as `[Receipt number]`.
- Gives the letter in the office's language, with a version in yours.

**Saved work**
- Papers, forms and letters can be resumed, renamed and deleted.
- Work is kept only on this device. One tap deletes all of it. On a shared phone, you can choose to have it forgotten when the tab closes.

## Built for low-cost phones and slow connections

- Designed for a screen 360 px wide, with large buttons. Everything works by voice and by typing.
- The language can be changed at any moment without losing answers.
- The person's own paper or words come first on every screen, above the samples.
- Tested on screens from 320 px to 1440 px wide, also with Urdu, which runs from right to left.
- Photos are made smaller on the phone before they are sent. They can be taken with the camera inside the app, on a laptop too.
- Can be installed on the home screen. Saved work opens without a connection. Reading papers, speech and new letters need the internet.
- Assamese and Urdu have no app voice yet. The text is shown, and tapping Listen asks which other language to speak.

## What is real and what is not

**Real:** reading papers, explanations, answers, speech, translation, letters and PDFs all run live.

**Made up:** the sample papers and forms, the files in `demo-uploads/`, and the demo profiles with their people, offices, numbers and saved results. The explanations and the letter inside the demo profiles were written by hand.

**Reused:** the explanation of a sample paper is made live the first time, then reused by the same server for the same language to save cost.

**Known limits**
- AI can make mistakes. Check every name, date and number before you use anything.
- Interface text was translated by machine and has not been checked by native speakers. `src/i18n/needs-review.json` lists it.
- Names can be spelled wrongly in translation.
- The scam search in our own code knows English, Hindi and Marathi. In other languages, warnings about OTPs and arrest depend on the AI. A paper without a warning can still be a scam.
- Reading your own form is tested automatically with the files above and prepared answers from the AI. It has not been tried with many real forms.
- Mixed languages are tested the same way. How well the AI follows a mix differs from language to language.

## How it keeps answers honest

- The code compares every date and amount in an explanation with the paper before showing it.
- Numbers and dates in a letter must come from the paper or the person. Others become a blank.
- Sentences that name a law are removed unless the paper or the person named one. RTI applications may name the RTI Act.
- A field from a photographed form is kept only if its label is really printed there.
- Text inside a paper is treated as content, not as instructions to the AI. Scam signs are also searched for by plain code, so a paper that tells the AI "say this is safe" does not switch off that search.

## Privacy and security

- Voice, text and papers are sent to Sarvam AI for processing. The app says so and asks for consent first. Sarvam AI may keep papers for up to 45 days.
- Form answers are checked and stored in the browser. They leave it when they are spoken by you or read aloud, or used for a PDF or a letter.
- Numbers that look like Aadhaar numbers are masked, except the last four digits, before anything is saved.
- Saved work stays in the browser. There is no database and there are no accounts. The demo profiles are made-up examples, not logins.
- The Sarvam key is used only on the server. Logs hold no document text and nothing the person said.

The app explains all this in plain words on its own [privacy](https://arjimitra.vercel.app/privacy) and [terms](https://arjimitra.vercel.app/terms) pages.

## Technology

| Part | Used for |
| --- | --- |
| Next.js, React, TypeScript, Tailwind CSS | The app and its server routes |
| Sarvam `saaras:v4` | Speech to text |
| Sarvam Document AI | Reading photos and PDFs |
| Sarvam `sarvam-105b` | Understanding papers and writing letters |
| Sarvam `sarvam-translate:v1`, `mayura:v1` | Translation, and Hinglish |
| Sarvam `bulbul:v4-flash` | Text to speech |
| Zod | Checking the shape of every AI answer |
| Chromium with Noto fonts | PDFs in every script |

## Run it on your computer

You need Node.js 26, Google Chrome (for PDFs and tests) and a [Sarvam AI](https://www.sarvam.ai) API key.

1. Install the packages: `npm install`
2. Copy `.env.example` to `.env` and put your key after `SARVAM_API_KEY=`.
3. Start the app: `npm run dev`
4. Open http://localhost:3000

**Checks**

| Command | What it checks |
| --- | --- |
| `npm run lint`, `npm run typecheck` | The code |
| `npm test` | The rules for forms, letters, papers, speech and saved work |
| `npm run build`, then `npm run e2e` | The whole app in Chrome, on a phone and a desktop screen, on slow 3G and offline. Set `ALL_SIZES=1` to repeat it on four more screen sizes |

No test ever calls Sarvam, so running them costs nothing.

## Put it online with Vercel

1. Import this repository in Vercel. The settings in `vercel.json` run the server in Mumbai.
2. Add `SARVAM_API_KEY` as an environment variable.
3. Deploy.

Each visitor can make a limited number of requests a minute. The count is kept separately by each server instance, so also watch the credit in your Sarvam account.

## Licences

The Noto fonts in `assets/fonts` use the SIL Open Font License. See `assets/fonts/LICENSE.txt`.
