import { questionFor, type Purpose } from "../interview/purposes";

// The mail the AI lead sends to department heads. It answers what people ask first:
// why, how long, who sees it, and whether this is about replacing them.

export type MappingEmail = { subject: string; body: string };

const longDate = (iso: string, locale: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "long", timeZone: "UTC" });

export function mappingEmail(opts: { orgName: string; url: string; deadline: string; language?: string; purpose?: Purpose; question?: string; minutes?: number }): MappingEmail {
  // The interview's length as the AI lead chose it.
  const min = opts.minutes ?? 10;
  const { orgName, url, deadline, language } = opts;
  if (opts.purpose === "challenges") return challengesEmail({ ...opts, question: opts.question?.trim() || questionFor("challenges", language ?? "en") });
  if (language === "da") {
    const date = longDate(deadline, "da-DK");
    return {
      subject: `${min} minutter: hvad tager for lang tid i jeres uge?`,
      body: `Hej

Vi vil finde ud af, hvor AI kan give ${orgName} tid tilbage. Dem, der ved det, er jer, der laver arbejdet.

Må jeg bede dig sende teksten herunder videre til din afdeling inden i dag?

---

Hvad tager for lang tid i din uge?

Det er en kort samtale på ca. ${min} minutter med Bacon, en AI. Du kan skrive eller tale, og det virker på din telefon.

${url}

- Det handler om det kedelige arbejde, ikke om dig. Vi spørger, hvad der tager for lang tid, ikke hvem der kan undværes.
- Svarene ses kun samlet for afdelingen, aldrig med navn. Det, du skriver, læses af en AI og gemmes ikke, kun de use cases, du selv sender.
- Du får resultatet at se. Vi lukker den ${date} og deler kataloget med alle kort efter.

---

Tak for hjælpen.`,
    };
  }
  const date = longDate(deadline, "en-GB");
  return {
    subject: `${min} minutes: what takes too long in your week?`,
    body: `Hi

We want to find where AI can give ${orgName} time back. The people who know are the ones doing the work.

Could you forward the text below to your department today?

---

What takes too long in your week?

It is a short conversation of about ${min} minutes with Bacon, an AI. Type or talk, and it works on your phone.

${url}

- This is about the dull work, not about you. We're asking what takes too long, not who can be spared.
- Answers are only seen per department, never by name. An AI reads what you write and it isn't kept, only the use cases you send.
- You'll see the result. We close on ${date} and share the catalogue with everyone soon after.

---

Thank you.`,
  };
}

// The baseline round: about the work and how teams work together, never about a person.
function challengesEmail({ orgName, url, deadline, language, question, minutes }: { orgName: string; url: string; deadline: string; language?: string; question: string; minutes?: number }): MappingEmail {
  const min = minutes ?? 10;
  if (language === "da") {
    const date = longDate(deadline, "da-DK");
    return {
      subject: `${min} minutter: hvad gør jeres arbejdsdag sværere?`,
      body: `Hej

Vi vil forstå, hvad der gør arbejdet hos ${orgName} sværere, end det behøver at være: opgaver, processer og samarbejdet mellem afdelinger. Dem, der ved det, er jer, der laver arbejdet.

Må jeg bede dig sende teksten herunder videre til din afdeling inden i dag?

---

${question}

Det er en kort samtale på ca. ${min} minutter med Bacon, en AI. Du kan skrive eller tale, og det virker på din telefon.

${url}

- Det handler om arbejdet og samarbejdet, ikke om dig eller dine kolleger. Tal om teams og roller, ikke navne.
- Svarene ses kun samlet for afdelingen, aldrig med navn. Det, du skriver, læses af en AI og gemmes ikke, kun de udfordringer, du selv sender.
- Du får resultatet at se. Vi lukker den ${date} og deler det med alle kort efter.

---

Tak for hjælpen.`,
    };
  }
  const date = longDate(deadline, "en-GB");
  return {
    subject: `${min} minutes: what makes your working day harder?`,
    body: `Hi

We want to understand what makes the work at ${orgName} harder than it needs to be: tasks, processes and how departments work together. The people who know are the ones doing the work.

Could you forward the text below to your department today?

---

${question}

It is a short conversation of about ${min} minutes with Bacon, an AI. Type or talk, and it works on your phone.

${url}

- This is about the work and how we work together, not about you or your colleagues. Talk about teams and roles, not names.
- Answers are only seen per department, never by name. An AI reads what you write and it isn't kept, only the challenges you send.
- You'll see the result. We close on ${date} and share it with everyone soon after.

---

Thank you.`,
  };
}

/** The day a new round closes. */
export function deadlineFrom(today: Date, days: number) {
  const d = new Date(today);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
