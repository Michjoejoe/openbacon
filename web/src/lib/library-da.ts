import type { LibraryUseCase } from "./library";
import { DEPARTMENT_DA, PAIN_TEXT } from "./library-departments";

// The starter library in Danish. Falls back to English for any id not listed here.
const DA: Record<string, Pick<LibraryUseCase, "title" | "problem" | "fix">> = {
  "call-notes": { title: "Opkald bliver til noter", problem: "Sælgerne skriver hvert kundeopkald op i hånden.", fix: "Opkald skrives ud og opsummeres i CRM, så sælgeren kan godkende dem." },
  "quote-drafts": { title: "Tilbud fra prislister på få minutter", problem: "Tilbud bygges fra bunden med priser fra flere ark.", fix: "Et udkast til tilbud bygges ud fra forespørgslen og de aktuelle priser." },
  "email-drafts": { title: "Kundemails får et udkast", problem: "De samme spørgsmål besvares i hånden hver dag.", fix: "Hver mail får et udkast ud fra godkendte svar, klar til at rette og sende." },
  "order-entry": { title: "Ordrer fra mail ind i ERP", problem: "Ordrer kommer som mails og PDF'er og tastes ind i ERP.", fix: "Ordrelinjer læses fra mailen og gøres klar i ERP til godkendelse." },
  "invoice-coding": { title: "Fakturaer bogfører sig selv", problem: "De samme leverandørfakturaer bogføres i hånden hver måned.", fix: "Fakturaer får et forslag til konto og moms, som godkendes med ét klik." },
  "month-end": { title: "Månedskommentarer får et udkast", problem: "Det tager en dag at skrive forklaringer til månedens tal.", fix: "Et første udkast til afvigelseskommentarer skrives ud fra tallene." },
  "job-ads": { title: "Jobopslag ud fra stillingen", problem: "Hvert jobopslag skrives fra et tomt ark.", fix: "Jobopslag og interviewspørgsmål får et udkast ud fra stillingsbeskrivelsen." },
  "handbook-answers": { title: "Svar fra personalehåndbogen", problem: "HR og IT svarer på de samme spørgsmål igen og igen.", fix: "Medarbejdere spørger en chat, der svarer ud fra håndbogen og linker til kilden." },
  "it-tickets": { title: "IT-sager sorteres og besvares", problem: "Simple IT-sager venter i køen sammen med de svære.", fix: "Sager sorteres, og de almindelige får svar med det samme." },
  "product-copy": { title: "Produkttekster på to sprog", problem: "Hvert produkt kræver håndskrevne tekster, ofte på to sprog.", fix: "Udkast skrives ud fra produktdata, så marketing kan rette dem." },
  "social-posts": { title: "Opslag ud fra nyheder og cases", problem: "Indholdsplaner skrider, fordi det tager tid at skrive.", fix: "Opslag får et udkast ud fra nyheder, cases og tidligere indhold." },
  "tender-answers": { title: "Udbudssvar ud fra tidligere tilbud", problem: "Udbud besvares fra bunden under tidspres.", fix: "Svar får et udkast ud fra tidligere tilbud og kravene." },
  "meeting-minutes": { title: "Møder får referat", problem: "Referater og opgavelister kommer sent eller slet ikke.", fix: "Referat og opgaver skrives ud fra mødet, og mødelederen tjekker dem." },
  "code-review": { title: "Kodegennemgang og tests får et udkast", problem: "Gennemgang og tests hober sig op bag nye funktioner.", fix: "En første gennemgang og forslag til tests laves for hver ændring." },
  "work-instructions": { title: "Arbejdsinstrukser ud fra noter", problem: "Instrukser til produktionen er længe om at blive skrevet og opdateret.", fix: "Instrukser får et udkast ud fra tegninger, noter og tidligere versioner." },
  "delivery-status": { title: "Hvor er min ordre, besvaret", problem: "Kundeservice slår leveringsstatus op i hånden.", fix: "Spørgsmål om status besvares automatisk ud fra sporingsdata." },
  "delay-notes": { title: "Beskeder om forsinkelser til kunder", problem: "Hver forsinkelse betyder, at alle berørte kunder skal have besked.", fix: "Beskeder om forsinkelser får et udkast pr. kunde ud fra ruten." },
  "contract-check": { title: "Kontrakter tjekkes mod en liste", problem: "Kontrakter læses linje for linje for de samme risici.", fix: "Hver kontrakt tjekkes mod jeres liste, og klausulerne at se på markeres." },
  "claims-intake": { title: "Skader opsummeres fra mails", problem: "Skader kommer som lange mails, der læses og tastes ind igen.", fix: "Hver skade opsummeres i sagssystemet, så en person kan vurdere den." },
  "guest-questions": { title: "Gæstespørgsmål på deres sprog", problem: "Spørgsmål om booking kommer på mange sprog hele døgnet.", fix: "Spørgsmål får et udkast til svar på gæstens sprog ud fra jeres oplysninger." },
  "case-summaries": { title: "Sagsresuméer til sagsbehandlere", problem: "Sagsbehandlere læser lange sager før hvert møde.", fix: "Et resumé af sagen laves klar med links til kilderne." },
  "energy-reports": { title: "Kunderapporter fra målerdata", problem: "Forbrugsrapporter samles i hånden for hver kunde.", fix: "Rapporter med en letforståelig opsummering laves ud fra målerdata." },
};

/** A library entry in the organisation's language. */
export function inLanguage<T extends LibraryUseCase>(entry: T, language: string): T {
  const pain = PAIN_TEXT[entry.id];
  if (language !== "da") return pain ? { ...entry, pain: pain.en } : entry;
  return { ...entry, ...DA[entry.id], ...DEPARTMENT_DA[entry.id], ...(pain ? { pain: pain.da } : {}) };
}
