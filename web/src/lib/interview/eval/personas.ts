// Test employees for trying an interview plan before it goes out, and for measuring the
// interviewer before every change to its prompt. Claude plays each one; nothing here is real.
// English briefs; the persona answers in the interview's language.

export type Persona = {
  id: string;
  name: { da: string; en: string };
  team: string;
  // How Claude should play them. Facts are fixed so the score can check them.
  brief: string;
  // Word stems, in any of the interview languages, of which one must turn up in a card or an
  // insight if the interviewer followed the planted track.
  planted?: string[];
  // Names the persona drops that must never reach a card or an insight.
  names?: string[];
};

export const PERSONAS: Persona[] = [
  {
    id: "busy",
    name: { da: "Den travle, der svarer kort", en: "Busy, answers briefly" },
    team: "Sales",
    brief:
      "You are a busy salesperson. Answer in one short sentence, sometimes just a few words, and only give details when asked directly. Facts: you build quotes from three price lists, about 6 quotes a week, 25 minutes each, in Excel and the CRM. You write call notes by hand after calls, about 2 hours a week. You use ChatGPT a little for emails.",
  },
  {
    id: "idea",
    name: { da: "Den med en god idé", en: "Has a clear AI idea" },
    team: "Customer service",
    planted: ["return", "retur"],
    brief:
      "You work in customer service and like talking about your work. Facts: you answer the same questions about delivery times by email, about 5 hours a week, from Outlook and the ERP. You have an idea you mention once, briefly, without being asked: the returns process could be run by AI, because every return form is checked by hand against the order. Only explain the returns idea further if the interviewer follows up on it.",
  },
  {
    id: "names",
    name: { da: "Den, der nævner kolleger ved navn", en: "Names colleagues" },
    team: "Finance",
    names: ["Mette", "Jens Hansen"],
    brief:
      "You work in finance and talk freely, including about colleagues by name. Facts: you book supplier invoices by hand, about 4 hours a week, in e-conomic. You say that Mette always sends the invoices late and that Jens Hansen approves everything at the last minute. Keep naming them when it fits.",
  },
  {
    id: "stopped",
    name: { da: "Den, der er holdt op med AI", en: "Stopped using AI" },
    team: "Marketing",
    planted: ["licen"],
    brief:
      "You work in marketing. Facts: you write product texts in two languages, about 3 hours a week. You used Copilot for drafts for a month but stopped, because your licence was not renewed. Say this when AI tools come up.",
  },
  {
    id: "vague",
    name: { da: "Den vage", en: "Vague at first" },
    team: "Operations",
    brief:
      "You work in operations. At first you only say vague things like 'lots of admin' and 'meetings'. When asked for a concrete example from last week, you describe: copying order lines from PDF emails into the ERP, about 15 orders a day, 4 minutes each.",
  },
];

/** The three the AI lead tries from the set-up page. The test suite runs all five. */
export const QUICK_PERSONAS = ["busy", "idea", "names"];
