Non-English-speaking Indian households and first-time smartphone users struggle to read English official notices, spot scam demands, fill paper forms, and write formal replies—which costs them tout fees, missed deadlines, rejected applications, and scam losses.

# ArjiMitra

ArjiMitra is a voice-first web app for paperwork. Take a photo of a paper and hear what it says in your own language. Fill in a form by answering one question at a time. Say what you want to answer, and get a proper letter for the office.

It works in 13 languages: Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu and English. Mixed speech such as Hinglish works too.

ArjiMitra is not a government service. It never sends anything for you and never asks for an OTP, PIN or password from a bank or office.

**Live demo: https://arjimitra.vercel.app**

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

## What it does

**Understand a paper**
- Explains a photo or PDF: who sent it, what they want, the last date and the amount.
- Shows the line each date and amount came from. If the paper does not say, the app says so.
- Answers questions about the paper, and warns about signs of a scam.

**Fill in a form**
- Asks for one detail at a time, by voice or typing, and asks "Is this correct?" before writing it down.
- Checks dates, PIN codes, mobile numbers and email addresses in code, not with AI.
- Never shows a form as filled while a needed detail is missing.
- Reads a photo of your own blank form too. Aadhaar, account and card numbers are never asked for. They are listed for you to write by hand.
- Gives a PDF, a text file, a WhatsApp message or a cover letter.

**Write a letter**
- Writes complaints, requests, replies to notices, leave letters, bank letters and RTI applications.
- Asks only for missing facts, never more than five. Anything it does not know stays a blank such as `[Receipt number]`.
- Gives the letter in the office's language, with a version in yours.

**Saved work**
- Papers, forms and letters can be resumed, renamed and deleted.
- Without an account, work is forgotten when the tab closes, unless you choose to keep it on the device.

## Built for low-cost phones and slow connections

- Designed for a screen 360 px wide, with large buttons. Everything works by voice and by typing.
- The language can be changed at any moment without losing answers.
- The **2G** button stops automatic speech and makes photos smaller (at most 1024 px, aiming for under 280 KB).
- Can be installed on the home screen. Saved work opens without a connection. Reading papers, speech and new letters need the internet.
- Assamese and Urdu have no app voice yet. The text is shown, and tapping Listen asks which other language to speak.

## What is real and what is not

**Real:** reading papers, explanations, answers, speech, translation, letters and PDFs all run live.

**Made up:** the sample papers and forms, and the demo profiles with their people, offices, numbers and saved results. The explanations and the letter inside the demo profiles were written by hand.

**Reused:** the explanation of a sample paper is made live the first time, then reused by the same server for the same language to save cost.

**Known limits**
- AI can make mistakes. Check every name, date and number before you use anything.
- Interface text was translated by machine and has not been checked by native speakers. `src/i18n/needs-review.json` lists it.
- Names can be spelled wrongly in translation.
- Accounts have been tested with a stand-in, not yet with a live Supabase project.
- Reading a photo of your own form has been tested with made-up answers, not yet with many real forms.

## How it keeps answers honest

- The code compares every date and amount in an explanation with the paper before showing it.
- Numbers and dates in a letter must come from the paper or the person. Others become a blank.
- Sentences that name a law are removed unless the paper or the person named one. RTI applications may name the RTI Act.
- A field from a photographed form is kept only if its label is really printed there.
- Text inside a paper is treated as content, not as instructions to the AI.

## Privacy and security

- Voice, text and papers are sent to Sarvam AI for processing. The app says so and asks for consent first. Sarvam AI may keep papers for up to 45 days.
- Form answers are checked and stored in the browser. They leave it when they are spoken by you or read aloud, or used for a PDF or a letter.
- Aadhaar numbers are masked, except the last four digits.
- Saved work stays in the browser. With an account it is also stored in Supabase, where row level security limits each person to their own rows.
- The Sarvam key is used only on the server. Logs hold no document text and nothing the person said.

## Technology

| Part | Used for |
| --- | --- |
| Next.js, React, TypeScript, Tailwind CSS | The app and its server routes |
| Sarvam `saaras:v4` | Speech to text |
| Sarvam Document AI | Reading photos and PDFs |
| Sarvam `sarvam-105b` | Understanding papers and writing letters |
| Sarvam `sarvam-translate:v1` | Translation |
| Sarvam `bulbul:v4-flash` | Text to speech |
| Zod | Checking the shape of every AI answer |
| Chromium with Noto fonts | PDFs in every script |
| Supabase (optional) | Accounts |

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
| `npm run build`, then `npm run e2e` | The whole app in Chrome, on a phone and a desktop screen, on slow 3G and offline |

No test ever calls Sarvam, so running them costs nothing.

## Accounts (optional)

Without this step the app shows "Local demo" on the profiles page, and everything else works.

1. Create a [Supabase](https://supabase.com) project and run `supabase/schema.sql` in its SQL editor.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, then build again.

## Put it online with Vercel

1. Import this repository in Vercel. The settings in `vercel.json` run the server in Mumbai.
2. Add `SARVAM_API_KEY` as an environment variable.
3. Deploy.

Each visitor can make a limited number of requests a minute. The count is kept separately by each server instance, so also watch the credit in your Sarvam account.

## Licences

The Noto fonts in `assets/fonts` use the SIL Open Font License. See `assets/fonts/LICENSE.txt`.
