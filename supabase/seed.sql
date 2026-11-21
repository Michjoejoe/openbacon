-- Test data that matches web/src/lib/demo-data.ts.
-- Members need real auth users, so owners are left empty here and added
-- when the first admin signs in (step 2).

insert into ai_vendors (name, domains, billing_patterns, category, default_risk_hint) values
  ('OpenAI', '{openai.com,chatgpt.com}', '{OPENAI,CHATGPT}', 'assistant', 'minimal'),
  ('Anthropic', '{anthropic.com,claude.ai}', '{ANTHROPIC,CLAUDE.AI}', 'assistant', 'minimal'),
  ('Microsoft', '{microsoft.com}', '{MICROSOFT*COPILOT}', 'assistant', 'minimal'),
  ('Notion', '{notion.so}', '{NOTION}', 'productivity', 'minimal'),
  ('Midjourney', '{midjourney.com}', '{MIDJOURNEY}', 'image', 'art50'),
  ('ElevenLabs', '{elevenlabs.io}', '{ELEVENLABS}', 'voice', 'art50'),
  ('Fireflies', '{fireflies.ai}', '{FIREFLIES}', 'meetings', 'minimal'),
  ('Intercom', '{intercom.com}', '{INTERCOM}', 'chatbot', 'art50'),
  ('Teamtailor', '{teamtailor.com}', '{TEAMTAILOR}', 'recruitment', 'high_risk'),
  ('Grammarly', '{grammarly.com}', '{GRAMMARLY}', 'writing', 'minimal'),
  ('GitHub', '{github.com}', '{GITHUB}', 'code', 'minimal'),
  ('Perplexity', '{perplexity.ai}', '{PERPLEXITY}', 'search', 'minimal'),
  ('Jasper', '{jasper.ai}', '{JASPER}', 'writing', 'art50');

insert into organizations (id, name, size, country, locale)
values ('00000000-0000-0000-0000-000000000001', 'Nordlys A/S', 180, 'DK', 'en');

insert into teams (org_id, name, headcount) values
  ('00000000-0000-0000-0000-000000000001', 'Sales', 24),
  ('00000000-0000-0000-0000-000000000001', 'Customer service', 18),
  ('00000000-0000-0000-0000-000000000001', 'Finance', 9),
  ('00000000-0000-0000-0000-000000000001', 'Marketing', 11),
  ('00000000-0000-0000-0000-000000000001', 'Management', 7),
  ('00000000-0000-0000-0000-000000000001', 'Engineering', 42),
  ('00000000-0000-0000-0000-000000000001', 'IT', 6),
  ('00000000-0000-0000-0000-000000000001', 'HR', 4);

with org as (select '00000000-0000-0000-0000-000000000001'::uuid as id),
t(name, vendor, team, cost, payments, users, data_access, personal, hr, risk, reason) as (values
  ('ChatGPT Plus', 'OpenAI', null, 1620, 9, 9, false, false, false, 'minimal', 'General assistant with no access to company data.'),
  ('Microsoft 365 Copilot', 'Microsoft', 'IT', 4560, 1, 20, true, true, false, 'minimal', 'Reads mail and documents. Needs guidelines, not high-risk.'),
  ('Claude Team', 'Anthropic', 'Engineering', 1350, 1, 6, false, false, false, 'minimal', 'Assistant for code and writing.'),
  ('Notion AI', 'Notion', 'Management', 600, 1, 15, true, false, false, 'minimal', 'Summarises internal notes.'),
  ('Midjourney', 'Midjourney', 'Marketing', 220, 2, 2, false, false, false, 'art50', 'Generated images must be labelled when used externally.'),
  ('ElevenLabs', 'ElevenLabs', 'Marketing', 160, 1, 1, false, false, false, 'art50', 'Synthetic voices must be disclosed.'),
  ('Fireflies.ai', 'Fireflies', 'Sales', 0, 0, 11, true, true, false, 'minimal', 'Records customer calls. Needs consent and a data processing agreement.'),
  ('Intercom Fin', 'Intercom', 'Customer service', 2900, 1, 5, true, false, false, 'art50', 'A customer-facing chatbot must say it''s an AI.'),
  ('Teamtailor AI', 'Teamtailor', 'HR', 0, 0, 3, true, true, true, 'high_risk', 'Used to screen applicants. Recruitment is high-risk (Annex III).'),
  ('Grammarly', 'Grammarly', 'Sales', 450, 3, 3, false, false, false, 'minimal', 'Spelling and grammar.'),
  ('GitHub Copilot', 'GitHub', 'Engineering', 760, 1, 8, true, false, false, 'minimal', 'Code suggestions in our own repos.'),
  ('Perplexity Pro', 'Perplexity', 'Management', 150, 1, 1, false, false, false, 'minimal', 'Search and research.')
)
insert into tools (org_id, vendor_id, team_id, name, monthly_cost, payment_count, user_count,
                   has_data_access, personal_data_flag, hr_flag, risk_class, risk_reason)
select org.id, v.id, tm.id, t.name, t.cost, t.payments, t.users,
       t.data_access, t.personal, t.hr, t.risk::risk_class, t.reason
from t
cross join org
join ai_vendors v on v.name = t.vendor
left join teams tm on tm.org_id = org.id and tm.name = t.team;

with org as (select '00000000-0000-0000-0000-000000000001'::uuid as id),
u(title, description, team, hours, mentions, in_team, status) as (values
  ('Calls turn into notes', 'Sellers write a summary after every customer call and paste it into the CRM.', 'Sales', 280, 9, 11, 'new'),
  ('Quotes in 10 minutes', 'Quotes are built from scratch in Word with prices from three different sheets.', 'Sales', 190, 6, 11, 'new'),
  ('Invoices book themselves', 'Finance books the same supplier invoices by hand every month.', 'Finance', 160, 4, 5, 'new'),
  ('Customer emails get a draft', 'Customer service answers the same 20 questions with text from a shared document.', 'Customer service', 420, 7, 8, 'pilot'),
  ('Meetings get minutes', 'Management meetings get automatic minutes and a task list in Teams.', 'Management', 120, 5, 6, 'rolled_out'),
  ('Product copy for the webshop', 'AI copy needed too much editing to save time.', 'Marketing', 90, 3, 7, 'stopped')
)
insert into use_cases (org_id, team_id, title, description, est_hours_per_year, mentions, interviews_in_team, status)
select org.id, tm.id, u.title, u.description, u.hours, u.mentions, u.in_team, u.status::use_case_status
from u
cross join org
join teams tm on tm.org_id = org.id and tm.name = u.team;

insert into decisions (org_id, week, kind, tag, title, evidence, value_label, action) values
  ('00000000-0000-0000-0000-000000000001', '2026-11-02', 'use_case', 'New use case · Sales', 'Calls turn into notes',
   'Sellers spend 6 hours a week on call notes. 9 of 11 mentioned it in their interview.', '≈ 280 h a year', 'Start pilot'),
  ('00000000-0000-0000-0000-000000000001', '2026-11-02', 'spend', 'Spend', 'Nine cards, one deal',
   'ChatGPT Plus is paid for in nine places. One Team plan also gets your data under control.', '−DKK 14,000 a year', 'See proposal'),
  ('00000000-0000-0000-0000-000000000001', '2026-11-02', 'compliance', 'AI Act · art. 50', 'The chatbot must say hi',
   'The chat on your website doesn''t say it''s an AI. Bacon has written the text.', 'Takes 2 minutes', 'Insert text');
