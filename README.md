People in India who are not comfortable reading or writing official language struggle with notices, bills and applications, which costs them missed deadlines, late fees and trips to someone who will read or write for them.

# ArjiMitra

ArjiMitra is a voice-first web app for paperwork. Take a photo of a paper and hear what it says in your own language. Then say what you want to answer, and get a proper letter for the office.

It works in 13 languages: Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu and English. Mixed speech such as Hinglish and Tanglish works too.

ArjiMitra is not a government service. It never sends a letter for you and never asks for an OTP, PIN or password.

## What it does

**Understand a paper**
- Reads a photo or PDF and explains it: who sent it, what they want, the last date and the amount.
- Shows the line in the paper that each date and amount came from. If the paper does not say, the app says so.
- Answers follow-up questions about the paper.
- Warns about signs of a scam, such as a request for an OTP or payment to a personal UPI ID.

**Write a letter**
- Writes complaints, requests, replies to notices, leave letters, bank letters and RTI applications.
- Asks only for missing facts, one at a time and never more than five.
- Shows a blank such as `[Receipt number]` for anything it does not know.
- Gives the letter in the office's language, with a version in yours.
- Changes the letter when you say what to change. You can download a PDF, copy it or share it on WhatsApp.

## Try it

1. Open the app and choose मराठी.
2. Tap **कागदपत्र समजून घ्या** and choose `samples/electricity-notice.png`.
3. Say or type `मी bill आधीच भरलं आहे`, then tap **पत्र लिहा**.
4. Answer the two questions with any made-up date and receipt number.

`samples/scam-letter-hindi.png` shows the scam warning.

**Please do not use real Aadhaar numbers, bank details or OTPs.**

## Built for low-cost phones and slow connections

- Everything can be done by voice, and everything also works by typing.
- Large buttons and text, designed for a screen 360 px wide.
- Photos are made smaller on the phone before they are sent. Blurred or dark photos get a warning first.
- If something fails, you can try again without saying everything again.
- Assamese and Urdu have no app voice yet. The text is shown large, and the app asks which other language to speak. It never switches by itself.

The app needs an internet connection.

## What is real and what is not

**Real:** reading papers, explanations, speech, translation, letters and PDFs all run live. No answers are stored or faked in advance.

**Made up:** the papers in `samples/`, with their names, offices and numbers.

**Not built yet:** filling in forms, recording notes, login and saved papers.

**Known limits**
- AI can make mistakes. Check every name, date and number before you use a letter.
- Names can be spelled wrongly in translation.
- The interface text was translated by machine. `src/i18n/needs-review.json` lists what a native speaker still has to check.
- Hindi and Urdu letters use the male verb form unless the name has a title such as Smt.

## How it keeps answers honest

- The code compares every date and amount in an explanation with the paper before showing it.
- Numbers and dates in a letter must come from the paper or the person. Others become a blank.
- Sentences that name a law are removed unless the paper or the person named one. RTI applications may name the RTI Act.
- Translations must keep every number and blank. If a line does not, it stays in English.
- Text inside a paper is treated as content, not as instructions to the AI.

## Privacy

- ArjiMitra has no accounts and no database. A paper and its letter stay in the open page and are gone when it is closed or reloaded.
- Voice, text and papers are sent to Sarvam AI for processing. The app says so and asks for consent first. Sarvam AI may keep papers for up to 45 days.
- Aadhaar numbers read from a paper are masked, except the last four digits.
- Logs hold no document text and nothing the person said.
- The Sarvam key is used only on the server.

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
| Chromium with Noto fonts | Letter PDFs in every script |

## Run it on your computer

You need Node.js 26, Google Chrome (for PDFs) and a [Sarvam AI](https://www.sarvam.ai) API key.

1. Install the packages: `npm install`
2. Copy `.env.example` to `.env` and put your key after `SARVAM_API_KEY=`.
3. Start the app: `npm run dev`
4. Open http://localhost:3000

Checks: `npm test`, `npm run typecheck` and `npm run build`.

## Put it online with Vercel

1. Import this repository in Vercel. The settings in `vercel.json` run the server in Mumbai.
2. Add `SARVAM_API_KEY` as an environment variable.
3. Deploy.

Each visitor can make a limited number of requests a minute. The count is kept separately by each server instance, so also watch the credit in your Sarvam account.

## Licences

The Noto fonts in `assets/fonts` use the SIL Open Font License. See `assets/fonts/LICENSE.txt`.
