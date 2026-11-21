import type { LibraryUseCase } from "./library";

// Use cases by department, and the sentence an employee recognises them by. Written from
// surveys of where each function's time goes, in the words people use about their own week.
// Hours are Bacon's estimates. Nothing here screens, scores or ranks people (AI Act).

type Text = { title: string; problem: string; fix: string; pain: string };
type Row = { id: string; departments: string[]; hours: [number, number]; riskNote?: string; en: Text; da: Text };

const rows: Row[] = [
  // Sales: data entry, lead research, scheduling and status meetings take the most time.
  { id: "crm-updates", departments: ["Sales"], hours: [1, 3],
    en: { title: "CRM stays up to date", problem: "The CRM has to be updated after every customer contact.", fix: "Changes are suggested from emails and calls, for the seller to approve.", pain: "Keeping the CRM up to date" },
    da: { title: "CRM holder sig selv opdateret", problem: "CRM skal opdateres efter hver kundekontakt.", fix: "Ændringer foreslås ud fra mails og opkald, så sælgeren kan godkende dem.", pain: "At holde CRM opdateret" } },
  { id: "lead-research", departments: ["Sales"], hours: [1, 3],
    en: { title: "Leads come with a short brief", problem: "Sellers read up on each company before first contact.", fix: "A short brief on the company and its people is ready before the call.", pain: "Reading up on a company before I contact them" },
    da: { title: "Leads kommer med et kort overblik", problem: "Sælgere læser op på hver virksomhed før første kontakt.", fix: "Et kort overblik over virksomheden er klar før opkaldet.", pain: "At læse op på en virksomhed, før jeg tager kontakt" } },
  { id: "meeting-prep", departments: ["Sales"], hours: [1, 2],
    en: { title: "Customer meetings prepare themselves", problem: "History, orders and open issues are gathered from several systems before each meeting.", fix: "A one-page summary of the customer is ready before the meeting.", pain: "Getting ready for customer meetings" },
    da: { title: "Kundemøder forbereder sig selv", problem: "Historik, ordrer og åbne sager samles fra flere systemer før hvert møde.", fix: "En side med overblik over kunden er klar før mødet.", pain: "At gøre mig klar til kundemøder" } },
  { id: "follow-up-emails", departments: ["Sales"], hours: [1, 2],
    en: { title: "Follow-ups are written for you", problem: "Follow-up emails slip after meetings.", fix: "A follow-up with the agreed next steps is drafted from the meeting.", pain: "Writing follow-ups after meetings" },
    da: { title: "Opfølgninger skriver sig selv", problem: "Opfølgningsmails bliver skubbet efter møder.", fix: "En opfølgning med de aftalte næste skridt får et udkast ud fra mødet.", pain: "At skrive opfølgninger efter møder" } },

  // Customer service: repeat questions and wrap-up after each contact.
  { id: "case-notes", departments: ["Customer service"], hours: [2, 4],
    en: { title: "Case notes write themselves", problem: "Every call ends with notes and a category in the system.", fix: "A summary and category are suggested when the call ends.", pain: "Writing up the case after each call" },
    da: { title: "Sagsnoter skriver sig selv", problem: "Hvert opkald slutter med noter og en kategori i systemet.", fix: "Et resumé og en kategori foreslås, når opkaldet slutter.", pain: "At skrive sagen op efter hvert opkald" } },
  { id: "case-sorting", departments: ["Customer service"], hours: [1, 2],
    en: { title: "Incoming cases sort themselves", problem: "Incoming mail is read and sent to the right person.", fix: "Each case gets a topic, an urgency and an owner to confirm.", pain: "Sorting incoming mail and sending it to the right person" },
    da: { title: "Nye sager sorterer sig selv", problem: "Indgående mails læses og sendes til den rette.", fix: "Hver sag får et emne, en hastegrad og en ejer at bekræfte.", pain: "At sortere indbakken og sende sager til den rette" } },
  { id: "answer-lookup", departments: ["Customer service"], hours: [1, 3],
    en: { title: "The right answer is one question away", problem: "Answers are spread across guides, old cases and colleagues.", fix: "Agents ask a chat that answers from approved sources and shows where.", pain: "Finding the right answer while the customer waits" },
    da: { title: "Det rigtige svar er ét spørgsmål væk", problem: "Svar ligger spredt i vejledninger, gamle sager og hos kolleger.", fix: "Medarbejdere spørger en chat, der svarer ud fra godkendte kilder og viser hvor.", pain: "At finde det rigtige svar, mens kunden venter" } },
  { id: "complaint-replies", departments: ["Customer service"], hours: [1, 2],
    en: { title: "Complaints get a careful first draft", problem: "Complaints take long to answer with the right tone and terms.", fix: "A draft reply is written from the case and your policy, for a person to send.", pain: "Answering complaints properly" },
    da: { title: "Klager får et gennemtænkt udkast", problem: "Klager tager lang tid at besvare med den rette tone og de rette vilkår.", fix: "Et udkast skrives ud fra sagen og jeres politik, og en person sender det.", pain: "At svare ordentligt på klager" } },

  // Finance: spreadsheets and reconciliation dominate the close.
  { id: "bank-reconciliation", departments: ["Finance"], hours: [2, 4],
    en: { title: "Bank lines match themselves", problem: "Bank lines are matched against entries in spreadsheets.", fix: "Likely matches are suggested, and only the odd ones need a look.", pain: "Reconciling bank and accounts" },
    da: { title: "Banklinjer afstemmer sig selv", problem: "Banklinjer afstemmes mod posteringer i regneark.", fix: "Sandsynlige match foreslås, og kun de skæve skal ses igennem.", pain: "At afstemme bank og konti" } },
  { id: "payment-reminders", departments: ["Finance"], hours: [1, 2],
    en: { title: "Reminders go out on time", problem: "Overdue invoices are followed up one by one.", fix: "Reminders are drafted per customer from what's overdue.", pain: "Chasing customers who haven't paid" },
    da: { title: "Rykkere kommer ud til tiden", problem: "Forfaldne fakturaer følges op én ad gangen.", fix: "Rykkere får et udkast pr. kunde ud fra det forfaldne.", pain: "At rykke kunder, der ikke har betalt" } },
  { id: "expense-receipts", departments: ["Finance"], hours: [1, 2],
    en: { title: "Receipts sort themselves", problem: "Missing receipts and expenses are chased across the company.", fix: "Receipts are read and matched, and only what's missing is chased.", pain: "Chasing receipts and expenses from colleagues" },
    da: { title: "Bilag sorterer sig selv", problem: "Manglende bilag og udlæg jagtes i hele virksomheden.", fix: "Bilag læses og matches, og kun det manglende følges op.", pain: "At jagte bilag og udlæg fra kolleger" } },
  { id: "management-reports", departments: ["Finance"], hours: [1, 3],
    en: { title: "Reports build from the numbers", problem: "Management reports are built by moving numbers between sheets.", fix: "The report is built from the system, with a draft of the comments.", pain: "Building reports from several spreadsheets" },
    da: { title: "Rapporter bygger sig af tallene", problem: "Ledelsesrapporter bygges ved at flytte tal mellem ark.", fix: "Rapporten bygges fra systemet med et udkast til kommentarer.", pain: "At bygge rapporter ud fra flere regneark" } },

  // Marketing: content production and reporting.
  { id: "content-repurpose", departments: ["Marketing"], hours: [1, 3],
    en: { title: "One text becomes many", problem: "The same message is rewritten for web, mail and social.", fix: "One approved text is adapted to each channel for you to edit.", pain: "Rewriting the same message for each channel" },
    da: { title: "Én tekst bliver til mange", problem: "Det samme budskab skrives om til web, mail og sociale medier.", fix: "Én godkendt tekst tilpasses hver kanal, så du kan rette den.", pain: "At skrive det samme budskab om til hver kanal" } },
  { id: "campaign-reports", departments: ["Marketing"], hours: [1, 3],
    en: { title: "Campaign reports build themselves", problem: "Numbers are pulled from several platforms into a report.", fix: "Numbers are gathered in one report with a plain summary.", pain: "Pulling campaign numbers together into a report" },
    da: { title: "Kampagnerapporter bygger sig selv", problem: "Tal hentes fra flere platforme og samles i en rapport.", fix: "Tallene samles i én rapport med en letlæst opsummering.", pain: "At samle kampagnetal til en rapport" } },
  { id: "newsletter-drafts", departments: ["Marketing"], hours: [1, 2],
    en: { title: "Newsletters start with a draft", problem: "Each newsletter starts from an empty page.", fix: "A draft is written from your news, products and earlier issues.", pain: "Getting the newsletter written" },
    da: { title: "Nyhedsbreve starter med et udkast", problem: "Hvert nyhedsbrev starter fra et tomt ark.", fix: "Et udkast skrives ud fra jeres nyheder, produkter og tidligere udgaver.", pain: "At få nyhedsbrevet skrevet" } },
  { id: "translations", departments: ["Marketing"], hours: [0.5, 2],
    en: { title: "Texts come in every language", problem: "Texts wait for translation into other languages.", fix: "A translation in your tone is ready for a person to check.", pain: "Getting texts translated into other languages" },
    da: { title: "Tekster kommer på alle sprog", problem: "Tekster venter på at blive oversat.", fix: "En oversættelse i jeres tone er klar, så en person kan tjekke den.", pain: "At få tekster oversat til andre sprog" } },

  // HR: routine admin and spreadsheets. No screening or scoring of people.
  { id: "onboarding-plans", departments: ["HR"], hours: [0.5, 2],
    en: { title: "New hires get a plan from day one", problem: "Plans and lists for each new hire are put together one at a time.", fix: "A plan and checklist are drafted from the role.", pain: "Making plans and lists for new colleagues" },
    da: { title: "Nye kolleger får en plan fra dag ét", problem: "Planer og lister laves enkeltvis for hver ny medarbejder.", fix: "En plan og tjekliste får et udkast ud fra stillingen.", pain: "At lave planer og lister til nye kolleger" } },
  { id: "hr-letters", departments: ["HR"], hours: [0.5, 2],
    en: { title: "Letters and contracts start from a draft", problem: "Contracts and letters are adapted from old templates.", fix: "A draft is filled in from the right template for HR to check.", pain: "Adapting contracts and letters from old templates" },
    da: { title: "Breve og kontrakter starter med et udkast", problem: "Kontrakter og breve tilpasses fra gamle skabeloner.", fix: "Et udkast udfyldes fra den rette skabelon, så HR kan tjekke det.", pain: "At tilpasse kontrakter og breve fra gamle skabeloner" } },
  { id: "hr-reports", departments: ["HR"], hours: [0.5, 2],
    en: { title: "HR numbers are always ready", problem: "Headcount and absence numbers are collected in spreadsheets.", fix: "Numbers are gathered at team level in one overview.", pain: "Collecting HR numbers in spreadsheets" },
    da: { title: "HR-tal er altid klar", problem: "Tal om medarbejdere og fravær samles i regneark.", fix: "Tallene samles på teamniveau i ét overblik.", pain: "At samle HR-tal i regneark" } },

  // IT: password resets and access are a large share of tickets.
  { id: "access-requests", departments: ["IT"], hours: [1, 3],
    en: { title: "Access requests handle themselves", problem: "Passwords and access take up a large share of tickets.", fix: "Common requests are solved by the person, with approval where it's needed.", pain: "Resetting passwords and giving people access" },
    da: { title: "Adgange håndterer sig selv", problem: "Adgangskoder og adgange fylder en stor del af sagerne.", fix: "Almindelige ønsker løses af personen selv, med godkendelse hvor det kræves.", pain: "At nulstille koder og give folk adgang" } },
  { id: "joiners-leavers", departments: ["IT"], hours: [0.5, 2],
    en: { title: "New starters are set up in one go", problem: "Accounts and equipment are set up and closed by hand-off lists.", fix: "A list per role is prepared, ready to approve.", pain: "Setting up and closing accounts when people start or leave" },
    da: { title: "Nye kolleger sættes op i ét hug", problem: "Konti og udstyr oprettes og lukkes efter lister.", fix: "En liste pr. rolle laves klar til godkendelse.", pain: "At oprette og lukke konti, når folk starter eller stopper" } },
  { id: "it-docs", departments: ["IT"], hours: [0.5, 2],
    en: { title: "Guides write themselves from tickets", problem: "Guides are out of date, so the same questions keep coming.", fix: "Guides are drafted from solved tickets.", pain: "Keeping guides and documentation up to date" },
    da: { title: "Vejledninger skriver sig selv fra sager", problem: "Vejledninger er forældede, så de samme spørgsmål bliver ved med at komme.", fix: "Vejledninger får et udkast ud fra løste sager.", pain: "At holde vejledninger og dokumentation opdateret" } },
  { id: "licence-overview", departments: ["IT"], hours: [0.5, 1],
    en: { title: "Licences get one overview", problem: "Licences and renewals are tracked in several places.", fix: "One overview of licences, use and renewals.", pain: "Keeping track of licences and renewals" },
    da: { title: "Licenser får ét overblik", problem: "Licenser og fornyelser følges flere steder.", fix: "Ét overblik over licenser, brug og fornyelser.", pain: "At holde styr på licenser og fornyelser" } },

  // Engineering: debugging, review and toil. Reviewing AI code is a new time sink.
  { id: "bug-triage", departments: ["Engineering"], hours: [2, 4],
    en: { title: "Bugs arrive with a likely cause", problem: "Finding the cause of an error in logs takes longer than the fix.", fix: "Logs are read and a likely cause is suggested.", pain: "Finding the cause of errors" },
    da: { title: "Fejl kommer med en sandsynlig årsag", problem: "Det tager længere at finde årsagen i logs end at rette fejlen.", fix: "Logs læses, og en sandsynlig årsag foreslås.", pain: "At finde årsagen til fejl" } },
  { id: "code-docs", departments: ["Engineering"], hours: [0.5, 2],
    en: { title: "Documentation keeps up with the code", problem: "Documentation falls behind the code.", fix: "Documentation is drafted from each change.", pain: "Writing and updating documentation" },
    da: { title: "Dokumentationen følger med koden", problem: "Dokumentationen halter efter koden.", fix: "Dokumentation får et udkast ud fra hver ændring.", pain: "At skrive og opdatere dokumentation" } },
  { id: "test-writing", departments: ["Engineering"], hours: [1, 3],
    en: { title: "Tests are drafted with the change", problem: "Tests are written last and get squeezed.", fix: "Test suggestions come with each change.", pain: "Writing tests" },
    da: { title: "Tests får et udkast med ændringen", problem: "Tests skrives til sidst og bliver klemt.", fix: "Forslag til tests følger med hver ændring.", pain: "At skrive tests" } },
  { id: "ticket-specs", departments: ["Engineering"], hours: [0.5, 2],
    en: { title: "Vague tasks become clear", problem: "Tasks arrive unclear and need several rounds of questions.", fix: "Each task gets a draft with questions and acceptance criteria.", pain: "Working out what a vague task really means" },
    da: { title: "Uklare opgaver bliver klare", problem: "Opgaver kommer uklare og kræver flere runder spørgsmål.", fix: "Hver opgave får et udkast med spørgsmål og krav.", pain: "At finde ud af, hvad en uklar opgave egentlig betyder" } },

  // Management.
  { id: "board-papers", departments: ["Management"], hours: [1, 2],
    en: { title: "Board papers start with a draft", problem: "Board papers are put together from many inputs.", fix: "A draft is built from reports and earlier papers.", pain: "Preparing board and management papers" },
    da: { title: "Bestyrelsesmateriale starter med et udkast", problem: "Bestyrelsesmateriale samles fra mange bidrag.", fix: "Et udkast bygges ud fra rapporter og tidligere materiale.", pain: "At forberede materiale til bestyrelse og ledelse" } },
  { id: "status-overview", departments: ["Management"], hours: [1, 2],
    en: { title: "Status comes to you", problem: "Status is collected from each manager before decisions.", fix: "One weekly summary is built from what's already written.", pain: "Getting a status from everyone" },
    da: { title: "Status kommer til dig", problem: "Status samles fra hver leder før beslutninger.", fix: "Ét ugentligt overblik bygges ud fra det, der allerede er skrevet.", pain: "At få en status fra alle" } },
  { id: "market-watch", departments: ["Management"], hours: [0.5, 1],
    en: { title: "The market in five minutes a week", problem: "Keeping up with competitors and customers is left until there's time.", fix: "A short weekly summary of what matters to you.", pain: "Keeping up with the market and competitors" },
    da: { title: "Markedet på fem minutter om ugen", problem: "Overblik over konkurrenter og kunder venter, til der er tid.", fix: "Et kort ugentligt overblik over det, der betyder noget for jer.", pain: "At følge med i markedet og konkurrenterne" } },
  { id: "policy-drafts", departments: ["Management"], hours: [0.5, 1],
    en: { title: "Plans and policies start from a draft", problem: "Plans, policies and announcements take many rounds.", fix: "A first draft is written from your notes.", pain: "Writing plans, policies and announcements" },
    da: { title: "Planer og politikker starter med et udkast", problem: "Planer, politikker og meddelelser tager mange runder.", fix: "Et første udkast skrives ud fra dine noter.", pain: "At skrive planer, politikker og meddelelser" } },

  // Operations.
  { id: "process-docs", departments: ["Operations"], hours: [0.5, 2],
    en: { title: "Procedures stay current", problem: "Procedures are out of date or live in people's heads.", fix: "Procedures are drafted from notes and walkthroughs.", pain: "Keeping procedures up to date" },
    da: { title: "Procedurer holder sig opdaterede", problem: "Procedurer er forældede eller findes kun i folks hoveder.", fix: "Procedurer får et udkast ud fra noter og gennemgange.", pain: "At holde procedurer opdateret" } },
  { id: "system-transfer", departments: ["Operations"], hours: [1, 3],
    en: { title: "Data moves between systems", problem: "The same data is typed into several systems.", fix: "Data is moved across for a person to approve.", pain: "Typing the same data into several systems" },
    da: { title: "Data flytter sig mellem systemer", problem: "De samme data tastes ind i flere systemer.", fix: "Data flyttes over, og en person godkender.", pain: "At taste de samme data ind i flere systemer" } },
  { id: "supplier-emails", departments: ["Operations", "Logistics"], hours: [1, 3],
    en: { title: "Supplier mails are tracked for you", problem: "Confirmations and dates from suppliers are followed up by mail.", fix: "Mails are read, and only what's late or different is flagged.", pain: "Following up with suppliers on confirmations and dates" },
    da: { title: "Leverandørmails følges for dig", problem: "Bekræftelser og datoer fra leverandører følges op på mail.", fix: "Mails læses, og kun det forsinkede eller afvigende markeres.", pain: "At følge op hos leverandører på bekræftelser og datoer" } },
  { id: "purchase-orders", departments: ["Operations"], hours: [1, 2],
    en: { title: "Purchase orders fill themselves in", problem: "Purchase orders are created from requests in mail and chat.", fix: "An order is prepared from the request for approval.", pain: "Creating purchase orders from requests" },
    da: { title: "Indkøbsordrer udfylder sig selv", problem: "Indkøbsordrer oprettes ud fra ønsker på mail og chat.", fix: "En ordre gøres klar ud fra ønsket til godkendelse.", pain: "At oprette indkøbsordrer ud fra ønsker" } },

  // Production.
  { id: "shift-handover", departments: ["Production"], hours: [0.5, 2],
    en: { title: "Shift handovers are ready", problem: "What happened on a shift is written up for the next one.", fix: "A handover is drafted from notes and machine data.", pain: "Writing the handover for the next shift" },
    da: { title: "Vagtoverlevering er klar", problem: "Det, der skete på vagten, skrives op til den næste.", fix: "En overlevering får et udkast ud fra noter og maskindata.", pain: "At skrive overlevering til næste vagt" } },
  { id: "deviation-reports", departments: ["Production"], hours: [0.5, 2],
    en: { title: "Deviations are written up fast", problem: "Deviations and near misses take long to report.", fix: "A report is drafted from a spoken or short note.", pain: "Reporting deviations and near misses" },
    da: { title: "Afvigelser skrives hurtigt op", problem: "Afvigelser og nærved-hændelser tager lang tid at rapportere.", fix: "En rapport får et udkast ud fra en kort note.", pain: "At rapportere afvigelser og nærved-hændelser" } },
  { id: "quality-docs", departments: ["Production"], hours: [0.5, 2],
    en: { title: "Quality documents gather themselves", problem: "Quality documentation is gathered for each batch or audit.", fix: "Documents are gathered and gaps are flagged.", pain: "Gathering quality documentation" },
    da: { title: "Kvalitetsdokumenter samler sig selv", problem: "Kvalitetsdokumentation samles til hver batch eller audit.", fix: "Dokumenter samles, og huller markeres.", pain: "At samle kvalitetsdokumentation" } },
  { id: "maintenance-logs", departments: ["Production"], hours: [0.5, 1],
    en: { title: "Fault history is one question away", problem: "Past faults and fixes are hard to find on the floor.", fix: "Ask a chat that answers from manuals and past fixes.", pain: "Finding out how a fault was fixed last time" },
    da: { title: "Fejlhistorik er ét spørgsmål væk", problem: "Tidligere fejl og løsninger er svære at finde på gulvet.", fix: "Spørg en chat, der svarer ud fra manualer og tidligere løsninger.", pain: "At finde ud af, hvordan en fejl blev løst sidst" } },

  // Logistics.
  { id: "shipping-docs", departments: ["Logistics"], hours: [1, 2],
    en: { title: "Shipping papers fill themselves in", problem: "Freight papers and customs documents are filled in for each shipment.", fix: "Documents are filled in from the order for a person to check.", pain: "Filling in freight papers and customs documents" },
    da: { title: "Fragtpapirer udfylder sig selv", problem: "Fragtpapirer og tolddokumenter udfyldes for hver forsendelse.", fix: "Dokumenter udfyldes fra ordren, så en person kan tjekke dem.", pain: "At udfylde fragtpapirer og tolddokumenter" } },
  { id: "stock-questions", departments: ["Logistics"], hours: [0.5, 2],
    en: { title: "Stock questions answer themselves", problem: "Colleagues and customers ask about stock and delivery all day.", fix: "A chat answers from the system.", pain: "Answering questions about stock and delivery" },
    da: { title: "Lagerspørgsmål besvarer sig selv", problem: "Kolleger og kunder spørger om lager og levering hele dagen.", fix: "En chat svarer ud fra systemet.", pain: "At svare på spørgsmål om lager og levering" } },
];

const entry = (r: Row): LibraryUseCase => ({
  id: r.id,
  ...r.en,
  departments: r.departments,
  industries: "all",
  hoursPerPerson: r.hours,
  ...(r.riskNote ? { riskNote: r.riskNote } : {}),
});

export const DEPARTMENT_LIBRARY: LibraryUseCase[] = rows.map(entry);

// Offered to any department: communication and "work about work" fill most office weeks.
const universalRows: Row[] = [
  { id: "inbox-triage", departments: [], hours: [1, 3],
    en: { title: "The inbox sorts itself", problem: "Long mail threads take time to read and answer.", fix: "Threads are summarised, with a draft reply.", pain: "Reading and answering long mail threads" },
    da: { title: "Indbakken sorterer sig selv", problem: "Lange mailtråde tager tid at læse og besvare.", fix: "Tråde opsummeres med et udkast til svar.", pain: "At læse og svare på lange mailtråde" } },
  { id: "meeting-followup", departments: [], hours: [1, 2],
    en: { title: "Meetings end with minutes and tasks", problem: "Notes and tasks from meetings get lost.", fix: "Minutes and tasks are written from the meeting.", pain: "Writing notes and tasks after meetings" },
    da: { title: "Møder slutter med referat og opgaver", problem: "Noter og opgaver fra møder forsvinder.", fix: "Referat og opgaver skrives ud fra mødet.", pain: "At skrive noter og opgaver efter møder" } },
  { id: "find-information", departments: [], hours: [1, 3],
    en: { title: "Find anything in one question", problem: "Time goes on searching for documents and information.", fix: "A chat finds it across your systems and shows the source.", pain: "Searching for documents and information" },
    da: { title: "Find alt med ét spørgsmål", problem: "Tiden går med at lede efter dokumenter og viden.", fix: "En chat finder det på tværs af jeres systemer og viser kilden.", pain: "At lede efter dokumenter og viden" } },
  { id: "status-updates", departments: [], hours: [0.5, 2],
    en: { title: "Status updates write themselves", problem: "Weekly updates are written from what's already done.", fix: "An update is drafted from your tasks and mail.", pain: "Writing status updates" },
    da: { title: "Statusopdateringer skriver sig selv", problem: "Ugentlige opdateringer skrives ud fra det, der allerede er lavet.", fix: "En opdatering får et udkast ud fra dine opgaver og mails.", pain: "At skrive statusopdateringer" } },
  { id: "copy-between-systems", departments: [], hours: [1, 3],
    en: { title: "Data moves on its own", problem: "The same information is copied between systems and sheets.", fix: "Data is moved across for you to approve.", pain: "Copying information between systems" },
    da: { title: "Data flytter sig selv", problem: "De samme oplysninger kopieres mellem systemer og ark.", fix: "Data flyttes over, så du kan godkende det.", pain: "At kopiere oplysninger mellem systemer" } },
];

export const UNIVERSAL_USE_CASES: LibraryUseCase[] = universalRows.map(entry);

export const DEPARTMENT_DA: Record<string, Text> = Object.fromEntries([...rows, ...universalRows].map((r) => [r.id, r.da]));

// The employee's words for the first set of use cases, in the same order of importance.
export const PAIN_TEXT: Record<string, { en: string; da: string }> = {
  "call-notes": { en: "Writing up notes after customer calls", da: "At skrive noter efter kundeopkald" },
  "quote-drafts": { en: "Building quotes from price lists", da: "At bygge tilbud ud fra prislister" },
  "email-drafts": { en: "Answering the same customer questions again", da: "At svare på de samme kundespørgsmål igen" },
  "order-entry": { en: "Typing orders from mail into the system", da: "At taste ordrer fra mail ind i systemet" },
  "invoice-coding": { en: "Booking supplier invoices", da: "At bogføre leverandørfakturaer" },
  "month-end": { en: "Explaining the numbers at month-end", da: "At forklare tallene ved månedsafslutning" },
  "job-ads": { en: "Writing job ads", da: "At skrive jobopslag" },
  "handbook-answers": { en: "Answering the same questions from colleagues", da: "At svare på de samme spørgsmål fra kolleger" },
  "it-tickets": { en: "Handling simple IT requests", da: "At håndtere simple IT-henvendelser" },
  "product-copy": { en: "Writing product texts", da: "At skrive produkttekster" },
  "social-posts": { en: "Coming up with posts and content", da: "At finde på opslag og indhold" },
  "tender-answers": { en: "Answering tenders", da: "At besvare udbud" },
  "meeting-minutes": { en: "Writing minutes and following up on tasks", da: "At skrive referater og følge op på opgaver" },
  "code-review": { en: "Reviewing code, also what AI has written", da: "At gennemgå kode, også det AI har skrevet" },
  "work-instructions": { en: "Writing and updating work instructions", da: "At skrive og opdatere arbejdsinstrukser" },
  "delivery-status": { en: "Looking up where an order is", da: "At finde ud af, hvor en ordre er" },
  "delay-notes": { en: "Telling customers about delays", da: "At give kunder besked om forsinkelser" },
  "contract-check": { en: "Reading contracts for the same risks", da: "At læse kontrakter for de samme risici" },
  "claims-intake": { en: "Reading claims and entering them in the system", da: "At læse skader og skrive dem ind i systemet" },
  "guest-questions": { en: "Answering guests in many languages", da: "At svare gæster på mange sprog" },
  "case-summaries": { en: "Reading long cases before meetings", da: "At læse lange sager før møder" },
  "energy-reports": { en: "Putting usage reports together", da: "At samle forbrugsrapporter" },
};

// Departments are often named in Danish. Bacon matches them to the same use cases.
const ALIASES: Record<string, string> = {
  salg: "sales", kundeservice: "customer service", support: "customer service", kundesupport: "customer service",
  økonomi: "finance", regnskab: "finance", bogholderi: "finance", personale: "hr", drift: "operations",
  ledelse: "management", direktion: "management", udvikling: "engineering", produktudvikling: "engineering",
  produktion: "production", logistik: "logistics", lager: "logistics", indkøb: "operations", it: "it",
};

export const departmentKey = (name: string) => {
  const key = name.trim().toLowerCase();
  return ALIASES[key] ?? key;
};
