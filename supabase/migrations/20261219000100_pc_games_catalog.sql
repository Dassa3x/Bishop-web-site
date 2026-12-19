-- Bishop PC Games catalog extension. This touches only the dedicated games tables.
-- All inventory rows are intentionally drafts until licensing, requirements and image rights are reviewed.
alter table public.games add column if not exists series text;
alter table public.games add column if not exists categories text[] not null default '{}';
alter table public.games add column if not exists price_tier text not null default 'custom' check (price_tier in ('classic','modern','custom'));
alter table public.games add column if not exists is_featured boolean not null default false;
alter table public.games add column if not exists verification_status text not null default 'pending_verification' check (verification_status in ('pending_verification','verified'));
create index if not exists games_series_idx on public.games(series) where not is_archived;
create index if not exists games_price_idx on public.games(selling_price_lkr) where not is_archived;
create index if not exists games_categories_gin_idx on public.games using gin(categories);

create or replace view public.public_games as
select id, slug, title, description, platform, release_year, developer, publisher,
       minimum_requirements, recommended_requirements, selling_price_lkr, availability,
       license_note, updated_at, series, categories, price_tier, is_featured, created_at
from public.games g
where g.is_published and not g.is_archived and g.license_verified and g.requirements_verified
  and g.verification_status = 'verified'
  and exists (select 1 from public.game_images i where i.game_id=g.id and i.image_kind='cover' and i.rights_verified);

-- Exact current 19-game inventory only. Insert-only on conflicts prevents a re-run from overwriting admin edits.
insert into public.games
  (slug,title,description,platform,release_year,series,categories,selling_price_lkr,price_tier,availability,license_note,license_verified,requirements_verified,verification_status,is_published,is_archived,minimum_requirements,recommended_requirements)
values
('call-of-duty-2003','Call of Duty','', 'PC',2003,'Call of Duty',array['Shooting & War'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('call-of-duty-2-2005','Call of Duty 2','', 'PC',2005,'Call of Duty',array['Shooting & War'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('call-of-duty-4-modern-warfare-2007','Call of Duty 4: Modern Warfare','', 'PC',2007,'Call of Duty',array['Shooting & War'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('call-of-duty-world-at-war-2008','Call of Duty: World at War','', 'PC',2008,'Call of Duty',array['Shooting & War'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('call-of-duty-modern-warfare-2-2009','Call of Duty: Modern Warfare 2','', 'PC',2009,'Call of Duty',array['Shooting & War'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('call-of-duty-black-ops-2010','Call of Duty: Black Ops','', 'PC',2010,'Call of Duty',array['Shooting & War'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('call-of-duty-modern-warfare-3-2011','Call of Duty: Modern Warfare 3','', 'PC',2011,'Call of Duty',array['Shooting & War'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('call-of-duty-black-ops-ii-2012','Call of Duty: Black Ops II','', 'PC',2012,'Call of Duty',array['Shooting & War'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('call-of-duty-ghosts-2013','Call of Duty: Ghosts','', 'PC',2013,'Call of Duty',array['Shooting & War'],250,'modern','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('call-of-duty-advanced-warfare-2014','Call of Duty: Advanced Warfare','', 'PC',2014,'Call of Duty',array['Shooting & War'],250,'modern','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('need-for-speed-underground-2003','Need for Speed: Underground','', 'PC',2003,'Need for Speed',array['Racing'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('need-for-speed-underground-2-2004','Need for Speed: Underground 2','', 'PC',2004,'Need for Speed',array['Racing'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('need-for-speed-prostreet-2007','Need for Speed: ProStreet','', 'PC',2007,'Need for Speed',array['Racing'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('need-for-speed-undercover-2008','Need for Speed: Undercover','', 'PC',2008,'Need for Speed',array['Racing'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('need-for-speed-shift-2009','Need for Speed: Shift','', 'PC',2009,'Need for Speed',array['Racing'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('shift-2-unleashed-2011','Shift 2: Unleashed','', 'PC',2011,'Need for Speed',array['Racing'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('need-for-speed-rivals-2013','Need for Speed: Rivals','', 'PC',2013,'Need for Speed',array['Racing'],100,'classic','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('need-for-speed-unbound-2022','Need for Speed: Unbound','', 'PC',2022,'Need for Speed',array['Racing'],250,'modern','check_availability','Pending verification. Installation service charge only; game license is not included.',false,false,'pending_verification',false,false,'{}','{}'),
('far-cry-6-2021','Far Cry 6','', 'PC',2021,'Far Cry',array['Action & Adventure','Open World','Shooting & War'],250,'modern','check_availability','Installation service charge only. Game license is not included.',false,false,'pending_verification',false,false,'{}','{}')
on conflict (slug) do nothing;
