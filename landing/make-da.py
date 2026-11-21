# Builds landing/da/index.html from landing/index.html: Danish text, DKK ex. moms, deeper paths.
# Run from landing/ after changing the English page: python3 make-da.py
# Every English string must be found; the script stops and lists the ones that were not.
import pathlib, sys

here = pathlib.Path(__file__).resolve().parent
s = (here / 'index.html').read_text()

T = [
# Head
('<html lang="en">', '<html lang="da">'),
('<meta property="og:image" content="https://bacon-landing.vercel.app/img/og-en.png">', '<meta property="og:image" content="https://bacon-landing.vercel.app/img/og-da.png">'),
('<meta name="twitter:image" content="https://bacon-landing.vercel.app/img/og-en.png">', '<meta name="twitter:image" content="https://bacon-landing.vercel.app/img/og-da.png">'),
('content="Bacon: the self-driving AI office. Open source."', 'content="Bacon: det selvkørende AI-kontor. Open source."'),
('<link rel="apple-touch-icon" href="apple-touch-icon.png">', '<link rel="apple-touch-icon" href="../apple-touch-icon.png">'),
('<p>A product from <a href="https://joejoe.agency"', '<p>Et produkt fra <a href="https://joejoe.agency"'),
('aria-label="Bacon on GitHub" title="Bacon on GitHub"', 'aria-label="Bacon på GitHub" title="Bacon på GitHub"'),
('<title>Bacon – the self-driving AI office. Open source.</title>', '<title>Bacon – det selvkørende AI-kontor. Open source.</title>'),
('content="Bacon interviews your people, finds the AI tools in use and turns it into use cases you can act on. For companies with 50–500 employees. You just approve."',
 'content="Bacon interviewer jeres medarbejdere, finder de AI-værktøjer, der bliver brugt, og gør det til use cases, I kan handle på. Til virksomheder med 50–500 ansatte. Du godkender bare."'),
('content="Bacon – the self-driving AI office"', 'content="Bacon – det selvkørende AI-kontor"'),
('content="Bacon interviews your people and finds the AI tools in use. You approve, edit or say no. For AI leads in companies with 50–500 people."',
 'content="Bacon interviewer jeres medarbejdere og finder de AI-værktøjer, der bliver brugt. Du godkender, retter eller siger nej. Til AI-ansvarlige i virksomheder med 50–500 ansatte."'),
('<meta property="og:url" content="https://bacon-landing.vercel.app/">', '<meta property="og:url" content="https://bacon-landing.vercel.app/da/">'),
('>Skip to content<', '>Spring til indhold<'),

# Banner + header
('<span class="banner-tag">Coming soon</span>', '<span class="banner-tag">Kommer snart</span>'),
('<span>Ask Bacon from Claude and ChatGPT.<span class="hide-xs"> An MCP connector is on its way.</span></span>', '<span>Spørg Bacon direkte fra Claude og ChatGPT.<span class="hide-xs"> En MCP-connector er på vej.</span></span>'),
('aria-label="Bacon home"', 'aria-label="Bacon forside"'),
('<nav class="nav" id="nav" aria-label="Main">', '<nav class="nav" id="nav" aria-label="Hovedmenu">'),
('<a href="#how">How it works</a>', '<a href="#how">Sådan virker det</a>'),
('<a href="#scan">The scan</a>', '<a href="#scan">Scanningen</a>'),
('<a href="#pricing">Pricing</a>', '<a href="#pricing">Priser</a>'),
('href="https://bacon-app-one.vercel.app/login">Log in</a>', 'href="https://bacon-app-one.vercel.app/login">Log ind</a>'),
('href="da/" hreflang="da" lang="da">Dansk</a>', 'href="../" hreflang="en" lang="en">English</a>'),
('>Book a pilot</a>', '>Book en pilot</a>'),

# Hero
('Open source · Hosted in the EU', 'Open source · Hostet i EU'),
('The self-driving AI office. <span class="punch">Open source.</span>', 'Det selvkørende AI-kontor. <span class="punch">Open source.</span>'),
('Bacon interviews your people, finds the AI tools already in use and turns it all into use cases you can act on. You approve, edit or say no.',
 'Bacon interviewer jeres medarbejdere, finder de AI-værktøjer, der allerede bliver brugt, og gør det hele til use cases, I kan handle på. Du godkender, retter eller siger nej.'),
('>See how it works</a>', '>Se, hvordan det virker</a>'),
('For companies with 50–500 people. Team level only.', 'Til virksomheder med 50–500 ansatte. Kun på teamniveau.'),
("alt=\"Bacon's mascot: an ink-drawn pig in amber sunglasses on a skateboard.\"", 'alt="Bacons maskot: en tuschtegnet gris med ravgule solbriller på et skateboard."'),

# How it works
('<span class="eyebrow">How it works</span>', '<span class="eyebrow">Sådan virker det</span>'),
('One loop. <span class="punch">You make the calls.</span>', 'Ét kredsløb. <span class="punch">Du træffer beslutningerne.</span>'),
('Interviews and the scan feed the use cases. You pick what to try, and Bacon writes the brief. The rest is on its way, and marked as such.',
 'Interviews og scanningen giver use cases. Du vælger, hvad I prøver, og Bacon skriver briefen. Resten er på vej, og det står der.'),
('<h3>Discover</h3>', '<h3>Opdag</h3>'),
('Find the AI tools people sign in to with their work account. Read-only, through Microsoft Entra.',
 'Find de AI-værktøjer, folk logger ind i med deres arbejdskonto. Kun læseadgang, via Microsoft Entra.'),
('<h3>Listen</h3>', '<h3>Lyt</h3>'),
('A five-minute chat with each employee, typed or spoken. Answers become ranked use cases per team.',
 'En chat på fem minutter med hver medarbejder, skrevet eller talt. Svarene bliver til prioriterede use cases pr. team.'),
('<h3>Decide</h3>', '<h3>Beslut</h3>'),
('Three decisions a week, with the reasons and the sources. Approve, edit or say no.',
 'Tre beslutninger om ugen, med begrundelser og kilder. Godkend, ret eller sig nej.'),
('<h3>Build</h3>', '<h3>Byg</h3>'),
('A build brief for every pilot: the problem, the fix and the human check. Nothing goes live without an owner.',
 'En byggebrief til hver pilot: problemet, løsningen og det menneskelige tjek. Intet går i drift uden en ejer.'),
('<h3>Ask ', '<h3>Spørg '),
('Ask Bacon from Claude or ChatGPT about your tools, use cases and interviews. Every answer cites its source.',
 'Spørg Bacon fra Claude eller ChatGPT om jeres værktøjer, use cases og interviews. Hvert svar angiver sin kilde.'),
('<span class="soon">Coming soon</span>', '<span class="soon">Kommer snart</span>'),
('<h3>Govern ', '<h3>Styr '),
('An AI register that fills itself in, with a suggested risk class and disclosure texts. You approve.',
 'Et AI-register, der udfylder sig selv, med forslag til risikoklasse og oplysningstekster. Du godkender.'),
('<h3>Measure ', '<h3>Mål '),
('Adoption, time saved and spend in one monthly report.', 'Udbredelse, sparet tid og forbrug i én månedsrapport.'),
('<h3>Learn ', '<h3>Lær '),
('Short, role-based courses that cover AI literacy under AI Act article 4.', 'Korte, rollebaserede kurser, der dækker AI-kompetencer efter AI Act artikel 4.'),
('<h3>Agents as colleagues ', '<h3>Agenter som kolleger '),
('Every agent and tool gets an owner, access rights and a cost you can see.', 'Hver agent og hvert værktøj får en ejer, adgangsrettigheder og en pris, du kan se.'),

# Scan
('<span class="eyebrow">The free scan</span>', '<span class="eyebrow">Den gratis scanning</span>'),
("What's really in use. <span class=\"punch\">Not what people guess.</span>", 'Det, der faktisk bliver brugt. <span class="punch">Ikke det, folk gætter på.</span>'),
("Connect Microsoft Entra with read-only access. Bacon looks through the apps people sign in to with their work account and the permissions they've granted, and picks out the AI tools.",
 'Forbind Microsoft Entra med kun læseadgang. Bacon kigger på de apps, folk logger ind i med deres arbejdskonto, og de rettigheder, de har givet, og finder AI-værktøjerne.'),
('aria-label="Sources"', 'aria-label="Kilder"'),
('<span class="src-state">Live · read-only</span>', '<span class="src-state">Kører · kun læseadgang</span>'),
('<span class="src-state">Coming soon</span>', '<span class="src-state">Kommer snart</span>'),
('Accounting is next, so you will also see what you pay for. Bacon never writes to your systems.',
 'Regnskab kommer som det næste, så I også kan se, hvad I betaler for. Bacon skriver aldrig i jeres systemer.'),
('Scan finished · Microsoft Entra', 'Scanning færdig · Microsoft Entra'),
('<span class="stat-k">AI apps found</span>', '<span class="stat-k">AI-apps fundet</span>'),
('<span class="stat-k">can read mail or files</span>', '<span class="stat-k">kan læse mail eller filer</span>'),
('<span class="stat-k">consented by users, not IT</span>', '<span class="stat-k">godkendt af brugere, ikke IT</span>'),
('Meeting notes app · Sales', 'Mødenote-app · Salg'),
('Reads calendar and mail', 'Læser kalender og mail'),
('11 people · user consent', '11 personer · brugergodkendt'),
('Approved by IT', 'Godkendt af IT'),
('Example scan. Your numbers will differ.', 'Eksempel på en scanning. Jeres tal vil være anderledes.'),

# Listen
('Interview · Sales · on a phone', 'Interview · Salg · på telefonen'),
("Hi, I'm Bacon, an AI. Your answers are shared by team, never by name.", 'Hej, jeg er Bacon, en AI. Dine svar deles pr. team, aldrig med navn.'),
('What takes up most of your week?', 'Hvad bruger du mest tid på i din uge?'),
('<span class="who">Employee</span>Writing up notes after every customer call.', '<span class="who">Medarbejder</span>At skrive noter efter hvert kundeopkald.'),
('About how many hours a week go to that?', 'Cirka hvor mange timer om ugen går der til det?'),
('<span>1–2 h</span><span>3–5 h</span><span>More than 5 h</span>', '<span>1–2 t</span><span>3–5 t</span><span>Mere end 5 t</span>'),
('<span class="who">Use case added</span>Calls turn into notes · about 4 h a week in Sales', '<span class="who">Use case tilføjet</span>Opkald bliver til noter · ca. 4 t om ugen i Salg'),
('An example interview: Bacon says it is an AI, asks what takes time and turns the answer into a use case.',
 'Et eksempel på et interview: Bacon siger, at den er en AI, spørger, hvad der tager tid, og gør svaret til en use case.'),
('<span class="eyebrow">Listen</span>', '<span class="eyebrow">Lyt</span>'),
('A five-minute chat. <span class="punch">On their phone, typed or spoken.</span>', 'En chat på fem minutter. <span class="punch">På telefonen, skrevet eller talt.</span>'),
("Everyone gets a link. No app, no login. Bacon says it's an AI before it starts, asks about the work, and listens to what is said, never how.",
 'Alle får et link. Ingen app, intet login. Bacon siger, at den er en AI, før den starter, spørger ind til arbejdet og lytter til, hvad der bliver sagt, aldrig hvordan.'),
('Answers are pooled per team and stored without a person ID. In Danish and English today.',
 'Svarene samles pr. team og gemmes uden person-id. På dansk og engelsk i dag.'),

# You decide
('<span class="eyebrow">You decide</span>', '<span class="eyebrow">Du bestemmer</span>'),
('Bacon does the groundwork. <span class="punch">You make the calls.</span>', 'Bacon laver forarbejdet. <span class="punch">Du træffer beslutningerne.</span>'),
('Bacon suggests and drafts. Nothing moves until a person says yes, and then only as a new suggestion or task, never a deletion.',
 'Bacon foreslår og skriver udkast. Intet sker, før et menneske siger ja, og så kun som et nyt forslag eller en ny opgave, aldrig en sletning.'),
('alt="The pig in sunglasses on a skateboard, holding a coffee."', 'alt="Grisen med solbriller på et skateboard med en kop kaffe."'),
('You approve. Bacon does the typing.', 'Du godkender. Bacon skriver.'),
('<b>Suggest</b><span>Bacon flags a use case or a tool and ranks it, with sources.</span>', '<b>Forslag</b><span>Bacon peger på en use case eller et værktøj og prioriterer det, med kilder.</span>'),
('<b>Draft</b><span>Bacon writes the build brief. It waits for you.</span>', '<b>Udkast</b><span>Bacon skriver byggebriefen. Den venter på dig.</span>'),
('<b>You approve</b><span>Approve, edit or say no. Nothing goes live without an owner.</span>', '<b>Du godkender</b><span>Godkend, ret eller sig nej. Intet går i drift uden en ejer.</span>'),

# Ask + Trust
('aria-label="Ask and trust"', 'aria-label="Spørg og tillid"'),
('<span class="eyebrow">Ask</span>', '<span class="eyebrow">Spørg</span>'),
('Ask Bacon. <span class="punch">Every answer cites its source.</span>', 'Spørg Bacon. <span class="punch">Hvert svar har en kilde.</span>'),
('Ask about your use cases, tools and interviews inside Bacon. Soon from Claude and ChatGPT too.',
 'Spørg om jeres use cases, værktøjer og interviews inde i Bacon. Snart også fra Claude og ChatGPT.'),
('Which team loses the most time to notes?', 'Hvilket team bruger mest tid på noter?'),
('Sales. 9 of 11 mentioned it in their interview.', 'Salg. 9 ud af 11 nævnte det i deres interview.'),
('<span class="ref">Interviews · Sales</span> <span class="ref">Use case</span>', '<span class="ref">Interviews · Salg</span> <span class="ref">Use case</span>'),
('MCP for Claude and ChatGPT · Coming soon', 'MCP til Claude og ChatGPT · Kommer snart'),
('<span class="eyebrow">Trust</span>', '<span class="eyebrow">Tillid</span>'),
('Team level. <span class="punch">Never per person.</span>', 'Teamniveau. <span class="punch">Aldrig pr. person.</span>'),
('Bacon never ranks who adopts and who resists. That keeps works councils and union reps on side.',
 'Bacon rangerer aldrig, hvem der tager AI til sig, og hvem der ikke gør. Det holder samarbejdsudvalg og tillidsfolk med om bordet.'),
('Read-only access to your systems', 'Kun læseadgang til jeres systemer'),
('No emotion recognition: what is said, never how', 'Ingen følelsesgenkendelse: hvad der bliver sagt, aldrig hvordan'),
("Says it's an AI before every interview", 'Siger, at den er en AI, før hvert interview'),
('Raw audio deleted after transcription', 'Rå lyd slettes efter transskription'),

# Where we fit
('<span class="eyebrow">Where we fit</span>', '<span class="eyebrow">Hvor vi passer ind</span>'),
('Software, not a consultancy. <span class="punch">And not a blank board.</span>', 'Software, ikke rådgivning. <span class="punch">Og ikke en tom tavle.</span>'),
('<h3>Versus spreadsheets and Notion</h3><p>The structure is built in and the data collects itself. You stop typing and start deciding.</p>',
 '<h3>I stedet for regneark og Notion</h3><p>Strukturen er bygget ind, og data samler sig selv. Du holder op med at taste og begynder at beslutte.</p>'),
('<h3>Versus a consulting programme</h3><p>The same loop, running every month, at a software price.</p>',
 '<h3>I stedet for et rådgivningsforløb</h3><p>Det samme kredsløb, hver måned, til en softwarepris.</p>'),
('<h3>Where we lose</h3><p>Companies with a full AI team and a legal department. They need a GRC suite. Not our game.</p>',
 '<h3>Hvor vi taber</h3><p>Virksomheder med et helt AI-team og en juridisk afdeling. De har brug for en GRC-løsning. Det er ikke os.</p>'),

# Measure + calculator
('alt="The pig in sunglasses on a stool, reading The Daily Bacon."', 'alt="Grisen med solbriller på en skammel, mens den læser The Daily Bacon."'),
('<span class="eyebrow">Measure ', '<span class="eyebrow">Mål '),
('One report a month. <span class="punch">Readable in one sitting.</span>', 'Én rapport om måneden. <span class="punch">Læst i ét stræk.</span>'),
('On the first of the month, Bacon will write three numbers and three recommendations, each linked to its source.',
 'Den første i hver måned skriver Bacon tre tal og tre anbefalinger, hver med link til sin kilde.'),
('Adoption per team, never per person', 'Udbredelse pr. team, aldrig pr. person'),
('Time saved, confirmed by the people who saved it', 'Sparet tid, bekræftet af dem, der sparede den'),
('Spend from your books, not from guesses', 'Forbrug fra jeres regnskab, ikke fra gæt'),
('aria-label="Value calculator"', 'aria-label="Værdiberegner"'),
('<h3>Until then, an estimate</h3>', '<h3>Indtil da: et skøn</h3>'),
('<label for="v-emp">Employees</label>', '<label for="v-emp">Ansatte</label>'),
('<label for="v-hrs">Hours saved per person a week</label><output id="o-hrs" for="v-hrs">2 h</output>',
 '<label for="v-hrs">Sparede timer pr. person om ugen</label><output id="o-hrs" for="v-hrs">2 t</output>'),
('<label for="v-cost">Cost of an hour</label><output id="o-cost" for="v-cost">€50</output></div>\n          <input id="v-cost" type="range" min="25" max="100" step="5" value="50">',
 '<label for="v-cost">Pris for en time</label><output id="o-cost" for="v-cost">375 kr.</output></div>\n          <input id="v-cost" type="range" min="200" max="750" step="25" value="375">'),
('We assume <b>3 in 10 employees</b> get a use case that works, and <b>46 working weeks</b> a year.',
 'Vi regner med, at <b>3 ud af 10 ansatte</b> får en use case, der virker, og <b>46 arbejdsuger</b> om året.'),
('<span class="stat-k">Worth</span><span class="stat-n" id="r-money">€276,000</span><span class="result-sub">a year, from <span id="r-hours">5,520 h</span> back.</span>',
 '<span class="stat-k">Værdi</span><span class="stat-n" id="r-money">2.070.000 kr.</span><span class="result-sub">om året, fra <span id="r-hours">5.520 t</span> sparet.</span>'),
('<span class="stat-k">Pays back</span>', '<span class="stat-k">Tjener sig ind</span>'),
('<span class="result-sub">what <span id="r-plan">Bacon Growth</span> costs you in a year.</span>', '<span class="result-sub">gange det, <span id="r-plan">Bacon Growth</span> koster jer om året.</span>'),
('An estimate, not a promise.', 'Et skøn, ikke et løfte.'),

# Pricing
('<span class="eyebrow">Pricing</span>', '<span class="eyebrow">Priser</span>'),
('Priced by company size. <span class="punch">Unlimited users.</span>', 'Pris efter virksomhedens størrelse. <span class="punch">Ubegrænsede brugere.</span>'),
('Pay for the size of your company, not for every seat that looks at a report.', 'Betal for virksomhedens størrelse, ikke for hver plads, der kigger på en rapport. Alle priser er ex. moms.'),
('aria-label="Billing period"', 'aria-label="Betalingsperiode"'),
('aria-pressed="true">Monthly</button>', 'aria-pressed="true">Månedligt</button>'),
('aria-pressed="false">Yearly <span class="save">−20%</span>', 'aria-pressed="false">Årligt <span class="save">−20&nbsp;%</span>'),
('<span id="billing-note">Billed monthly. Switch to yearly and save 20%.</span>', '<span id="billing-note">Betales månedligt, ex. moms. Skift til årligt, og spar 20&nbsp;%.</span>'),
('Free <span class="plan-for">Self-hosted, open source</span>', 'Gratis <span class="plan-for">Hostet af jer selv, open source</span>'),
("Run Bacon's core on your own servers with your own AI keys. No licence fee, no seat count.",
 'Kør Bacons kerne på jeres egne servere med jeres egne AI-nøgler. Ingen licens, ingen optælling af pladser.'),
('<li>AI scan</li><li>AI register</li><li>Idea pipeline</li><li>Unlimited users</li><li>Bring your own API keys</li>',
 '<li>AI-scanning</li><li>AI-register</li><li>Idé-pipeline</li><li>Ubegrænsede brugere</li><li>Brug jeres egne API-nøgler</li>'),
('>Self-host for free</a>', '>Host det selv gratis</a>'),
('<span data-price="390">€390</span><small>/ month</small>', '<span data-price="2900">2.900 kr.</span><small>/ md. ex. moms</small>'),
('data-was="390"', 'data-was="2900"'),
('<span data-price="890">€890</span><small>/ month</small>', '<span data-price="6600">6.600 kr.</span><small>/ md. ex. moms</small>'),
('data-was="890"', 'data-was="6600"'),
('<span class="plan-for">50–150 employees</span>', '<span class="plan-for">50–150 ansatte</span>'),
('<span class="plan-for">150–500 employees</span>', '<span class="plan-for">150–500 ansatte</span>'),
('<span class="plan-for">500+ employees</span>', '<span class="plan-for">500+ ansatte</span>'),
('<li>Hosted in the EU</li><li>AI Act documentation</li><li>100 interviews a year</li>', '<li>Hostet i EU</li><li>AI Act-dokumentation</li><li>100 interviews om året</li>'),
('<span class="rec">Recommended</span>', '<span class="rec">Anbefalet</span>'),
('<li><b>Everything in Start</b></li><li>Adoption, spend and monthly report</li><li>SSO and DPO overview</li><li>300 interviews a year</li>',
 '<li><b>Alt i Start</b></li><li>Udbredelse, forbrug og månedsrapport</li><li>SSO og DPO-overblik</li><li>300 interviews om året</li>'),
('<span class="plan-price plan-price-text">Contact for price</span>', '<span class="plan-price plan-price-text">Kontakt os for pris</span>'),
('<li>Multiple companies</li><li>SLA and API</li><li>Dedicated EU hosting</li>', '<li>Flere selskaber</li><li>SLA og API</li><li>Dedikeret hosting i EU</li>'),
('>Talk to us</a>', '>Tal med os</a>'),
('Hosted in the EU</li>', 'Hostet i EU</li>'),

# FAQ
('Good questions. <span class="punch">Straight answers.</span>', 'Gode spørgsmål. <span class="punch">Ærlige svar.</span>'),
('<summary>What does Bacon actually do?</summary><p>It interviews your people, finds the AI tools already in use and turns it into use cases you can act on. You approve, edit or say no.</p>',
 '<summary>Hvad gør Bacon egentlig?</summary><p>Den interviewer jeres medarbejdere, finder de AI-værktøjer, der allerede bliver brugt, og gør det til use cases, I kan handle på. Du godkender, retter eller siger nej.</p>'),
("<summary>Is it open source?</summary><p>Yes. Bacon's core is open source. Self-host the Community edition for free, or let us host it in the EU.</p>",
 '<summary>Er det open source?</summary><p>Ja. Bacons kerne er open source. Host Community-udgaven selv gratis, eller lad os hoste den i EU.</p>'),
('<summary>What do I need to self-host?</summary><p>Your own API keys for the AI model and voice agent. You pay those providers directly.</p>',
 '<summary>Hvad skal jeg bruge for at hoste det selv?</summary><p>Jeres egne API-nøgler til AI-modellen og stemmeagenten. I betaler de udbydere direkte.</p>'),
('<summary>Can you see what each employee says?</summary><p>No. Everything is shown per team, and findings are stored without a person ID. Bacon never scores people.</p>',
 '<summary>Kan I se, hvad hver medarbejder siger?</summary><p>Nej. Alt vises pr. team, og fund gemmes uden person-id. Bacon giver aldrig folk en score.</p>'),
('<summary>Where does our data live?</summary><p>In the EU. Access to your systems is read-only, and raw audio is deleted after transcription unless you choose otherwise.</p>',
 '<summary>Hvor ligger vores data?</summary><p>I EU. Adgangen til jeres systemer er kun læseadgang, og rå lyd slettes efter transskription, medmindre I vælger andet.</p>'),
('<summary>How long does it take to get started?</summary><p>About an hour of your time. Your people just open a link on their phone, with no app and no login.</p>',
 '<summary>Hvor lang tid tager det at komme i gang?</summary><p>Omkring en time af din tid. Jeres medarbejdere åbner bare et link på telefonen, uden app og uden login.</p>'),

# Final CTA
('Pilot · three Nordic companies this quarter', 'Pilot · tre nordiske virksomheder i dette kvartal'),
('See what AI is worth to you. <span class="punch">In 90 days.</span>', 'Se, hvad AI er værd for jer. <span class="punch">På 90 dage.</span>'),
('<li>About an hour of your time to get started</li>', '<li>Omkring en time af din tid for at komme i gang</li>'),
('<li>Your people open a link on their phone. No app, no login</li>', '<li>Medarbejderne åbner et link på telefonen. Ingen app, intet login</li>'),
('<li>Hosted in the EU, shown per team only</li>', '<li>Hostet i EU, kun vist pr. team</li>'),
('mailto:hello@heybacon.ai?subject=Bacon%20pilot', 'mailto:hello@heybacon.ai?subject=Bacon-pilot'),

# Footer
('<strong>The self-driving AI office. Open source.</strong><br>Made in the Nordics. Hosted in the EU.',
 '<strong>Det selvkørende AI-kontor. Open source.</strong><br>Lavet i Norden. Hostet i EU.'),
('<b>Product</b>', '<b>Produkt</b>'),
('MCP for Claude and ChatGPT – coming soon', 'MCP til Claude og ChatGPT – kommer snart'),
('<b>Company</b>', '<b>Virksomhed</b>'),
]

missing = []
for en, da in T:
    if en not in s:
        missing.append(en[:80])
        continue
    s = s.replace(en, da)
if missing:
    sys.exit('Not found in index.html:\n  ' + '\n  '.join(missing))

# Paths for the subfolder
for a, b in [('href="icon.svg"', 'href="../icon.svg"'), ('href="../design-system/', 'href="../../design-system/'),
             ('href="styles.css"', 'href="../styles.css"'), ('src="app.js"', 'src="../app.js"'), ('src="img/', 'src="../img/')]:
    s = s.replace(a, b)

(here / 'da/index.html').write_text(s)
print('Wrote da/index.html')
