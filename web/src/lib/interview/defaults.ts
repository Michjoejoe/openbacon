import type { InterviewSetup } from "@/lib/start-plan";

// Bacon's suggested interview. Used by the setup step and by interview links.
export const DEFAULT_INTERVIEW: InterviewSetup = {
  intro: "We want to find out where AI can save you time. There are no wrong answers.",
  questions: [
    "Walk me through a normal week. What takes up most of your time?",
    "Which tasks feel repetitive, like copying or retyping?",
    "Do you already use AI tools at work? For what?",
  ],
  minutes: 5,
  delivery: "email",
  recipientCount: 0,
};

// Danish wording of Bacon's suggested texts. Questions the AI lead wrote themselves are
// used as written; the agent asks them in the interview language either way.
const DANISH: Record<string, string> = {
  [DEFAULT_INTERVIEW.intro]: "Vi vil gerne finde ud af, hvor AI kan spare dig tid. Der er ingen forkerte svar.",
  "Walk me through a normal week. What takes up most of your time?": "Fortæl om en helt normal uge. Hvad bruger du mest tid på?",
  "Which tasks feel repetitive, like copying or retyping?": "Hvilke opgaver føles gentagende, som at kopiere eller taste det samme igen?",
  "Where do you wait for information or for other people?": "Hvor venter du på information eller på andre?",
  "Do you already use AI tools at work? For what?": "Bruger du allerede AI-værktøjer i dit arbejde? Til hvad?",
  "If you had an extra hour every day, what would you do with it?": "Hvis du fik en ekstra time hver dag, hvad ville du så bruge den på?",
  // The challenges purpose (lib/interview/purposes.ts).
  "We want to understand what makes the work harder than it needs to be. There are no wrong answers.": "Vi vil gerne forstå, hvad der gør arbejdet sværere, end det behøver at være. Der er ingen forkerte svar.",
  "Walk me through a normal week. Where does the work get stuck or take longer than it should?": "Fortæl om en helt normal uge. Hvor går arbejdet i stå, eller tager længere tid, end det burde?",
  "Where do handoffs to other teams cause waiting, rework or mistakes?": "Hvor giver overleveringer til andre teams ventetid, dobbeltarbejde eller fejl?",
  "Where does information get lost, or is it unclear who decides?": "Hvor går information tabt, eller er det uklart, hvem der beslutter?",
};

export const localise = (language: string, text: string) => (language === "da" ? (DANISH[text] ?? text) : text);
