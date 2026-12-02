-- Starter list of restricted words, added once so you never have to type the common ones.
-- Words you add, edit or delete in Admin > Settings afterwards are never touched by this script, and it only ever runs once
-- (running it again does nothing, so words you deleted on purpose stay deleted).
-- "Severe" words are also blocked inside other words and inside names with spaces and symbols removed.
-- Only words that never appear inside harmless words are marked severe.

create table if not exists public.seed_flags (key text primary key, done_at timestamptz not null default now());
alter table public.seed_flags enable row level security;

do $$
declare
  w text;
  sev text[] := array[
    'fuck','fucker','motherfucker','nigger','nigga','faggot','cunt','bitch','whore','slut','bastard','dickhead',
    'asshole','shithead','bullshit','wanker','twat','retard','paedophile','pedophile','rapist','kill yourself',
    'ashawo','oloshi','nazi','hitler'
  ];
  mild text[] := array[
    'shit','dick','pussy','cock','piss','porn','porno','nudes','nsfw','blowjob',
    'handjob','horny','erotic','escort','hooker','prostitute','orgy','masturbate','dildo',
    'ass','arse','bollocks','prick',
    
    '419','yahoo yahoo','yahoo boy','double your money','investment doubler',
    'bitcoin doubler','send nudes','nudes for sale','hookup','one night stand','sugar daddy','sugar mummy','sugar mommy',
    'cocaine','heroin','meth','weed plug','drug plug','loud plug','mdma','lsd','tramadol','codeine','ecstasy',
    'counterfeit','fake id','fake passport','hacked account','carding','cvv','bank logs','money flip','cashapp flip',
    'ponzi','pyramid scheme','get rich quick','guaranteed returns','free followers',
    'buy followers','buy likes','official parrel','parrel support','parrel admin','parrel staff'
  ];
begin
  if exists (select 1 from public.seed_flags where key = 'restricted_words_starter') then return; end if;

  foreach w in array sev loop
    if not exists (select 1 from public.banned_keywords where word = w) then
      insert into public.banned_keywords (word, contains) values (w, true);
    end if;
  end loop;

  foreach w in array mild loop
    if not exists (select 1 from public.banned_keywords where word = w) then
      insert into public.banned_keywords (word, contains) values (w, false);
    end if;
  end loop;

  insert into public.seed_flags (key) values ('restricted_words_starter');
end $$;
