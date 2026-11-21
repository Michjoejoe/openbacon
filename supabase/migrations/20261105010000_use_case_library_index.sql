-- An upsert can't target a partial index without repeating its condition. A plain unique
-- index does the same job, because empty library ids never clash with each other.
drop index use_cases_library;
create unique index use_cases_library on use_cases (org_id, library_id);
