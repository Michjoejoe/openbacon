-- answer_cap touches no tables, but the linter (and good practice) wants a fixed search_path.
alter function public.answer_cap(int) set search_path = '';
