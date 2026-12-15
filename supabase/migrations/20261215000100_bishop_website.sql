-- Bishop Technologies website database (independent from the POS application).
-- Apply with: supabase db push, or paste into the Supabase SQL editor.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create or replace function public.is_site_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin');
$$;
revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to authenticated;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  department text not null check (department in ('computer','mobile')),
  parent_id uuid references public.categories(id) on delete set null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (department, name, parent_id)
);
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null check (length(trim(name)) between 1 and 200),
  brand text,
  category_id uuid references public.categories(id) on delete set null,
  subcategory text,
  description text not null default '',
  specifications jsonb not null default '{}'::jsonb,
  selling_price_lkr numeric(12,2) check (selling_price_lkr is null or selling_price_lkr >= 0),
  proposed_price_lkr numeric(12,2) check (proposed_price_lkr is null or proposed_price_lkr >= 0),
  price_approved boolean not null default false,
  stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
  availability text not null default 'check_availability' check (availability in ('in_stock','out_of_stock','check_availability')),
  warranty text,
  is_featured boolean not null default false,
  is_published boolean not null default false,
  is_archived boolean not null default false,
  internal_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists products_category_public_idx on public.products(category_id, is_published, is_archived);
create index if not exists products_updated_idx on public.products(updated_at desc);
create index if not exists products_name_search_idx on public.products using gin (to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(brand,'') || ' ' || coalesce(description,'')));
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null,
  alt_text text not null default '',
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  rights_verified boolean not null default false,
  created_at timestamptz not null default now(),
  unique(product_id, storage_path)
);
create index if not exists product_images_product_idx on public.product_images(product_id, sort_order);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  platform text not null default 'PC',
  release_year integer check (release_year is null or release_year between 1970 and 2100),
  developer text,
  publisher text,
  minimum_requirements jsonb not null default '{}'::jsonb,
  recommended_requirements jsonb not null default '{}'::jsonb,
  selling_price_lkr numeric(12,2) check (selling_price_lkr is null or selling_price_lkr >= 0),
  availability text not null default 'check_availability' check (availability in ('in_stock','out_of_stock','check_availability')),
  license_note text not null default 'Availability and legitimate license to be confirmed by Bishop Technologies.',
  license_verified boolean not null default false,
  requirements_verified boolean not null default false,
  is_published boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists games_catalog_idx on public.games(is_published, is_archived, title);
create table if not exists public.game_images (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  storage_path text not null,
  image_kind text not null default 'cover' check (image_kind in ('cover','screenshot')),
  alt_text text not null default '',
  rights_verified boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique(game_id, storage_path)
);

create table if not exists public.repair_jobs (
  id uuid primary key default gen_random_uuid(),
  tracking_code_hash text not null unique,
  tracking_code_hint text not null,
  customer_name text not null,
  customer_phone text,
  customer_email text,
  device_type text not null,
  device_brand text,
  device_model text,
  reported_issue text not null,
  estimated_cost_lkr numeric(12,2) check (estimated_cost_lkr is null or estimated_cost_lkr >= 0),
  status text not null default 'job_received' check (status in ('job_received','diagnosing','waiting_customer_approval','waiting_parts','repair_in_progress','quality_testing','repair_completed','ready_for_collection','collected','cancelled')),
  date_received date not null default current_date,
  estimated_completion date,
  internal_notes text not null default '',
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists repair_jobs_status_idx on public.repair_jobs(status, updated_at desc);
create table if not exists public.repair_job_updates (
  id uuid primary key default gen_random_uuid(),
  repair_job_id uuid not null references public.repair_jobs(id) on delete cascade,
  status text not null,
  public_message text not null,
  created_at timestamptz not null default now()
);
create index if not exists repair_updates_job_idx on public.repair_job_updates(repair_job_id, created_at desc);

create table if not exists public.software_projects (
  id uuid primary key default gen_random_uuid(),
  tracking_code_hash text not null unique,
  tracking_code_hint text not null,
  project_name text not null,
  client_name text not null,
  client_phone text,
  client_email text,
  project_type text not null,
  start_date date not null default current_date,
  expected_completion date,
  current_phase text not null default 'project_received' check (current_phase in ('project_received','requirements_analysis','ui_ux_design','development','testing','client_review','deployment','completed','on_hold')),
  progress_percent integer not null default 0 check (progress_percent between 0 and 100),
  internal_notes text not null default '',
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists software_projects_phase_idx on public.software_projects(current_phase, updated_at desc);
create table if not exists public.software_project_updates (
  id uuid primary key default gen_random_uuid(),
  software_project_id uuid not null references public.software_projects(id) on delete cascade,
  phase text not null,
  progress_percent integer not null check (progress_percent between 0 and 100),
  public_message text not null,
  created_at timestamptz not null default now()
);
create index if not exists software_updates_project_idx on public.software_project_updates(software_project_id, created_at desc);

create table if not exists public.warranties (
  id uuid primary key default gen_random_uuid(),
  reference_hash text not null unique,
  reference_hint text not null,
  product_or_device text not null,
  customer_name text not null,
  purchase_or_repair_date date not null,
  warranty_months integer not null check (warranty_months between 0 and 120),
  warranty_expiry date generated always as (purchase_or_repair_date + make_interval(months => warranty_months)::interval) stored,
  warranty_status text not null default 'active' check (warranty_status in ('active','void','claim_in_progress')),
  public_conditions text not null default '',
  internal_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists warranties_expiry_idx on public.warranties(warranty_expiry);

create table if not exists public.website_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists public.portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null default '',
  tags text[] not null default '{}',
  year text not null default to_char(current_date,'YYYY'),
  url text,
  gradient text not null default 'from-emerald-700 to-teal-500',
  sort_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.admin_activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Public views intentionally omit exact quantities, internal notes and customer data.
create or replace view public.public_catalog as
select p.id, p.sku, p.name, p.brand, p.category_id, c.name as category_name, c.department, p.subcategory,
       p.description, p.specifications,
       case when p.price_approved then p.selling_price_lkr else null end as selling_price_lkr,
       case when p.stock_quantity > 0 then 'in_stock'
            when p.stock_quantity = 0 then 'out_of_stock'
            else p.availability end as availability,
       p.warranty, p.is_featured, p.updated_at
from public.products p left join public.categories c on c.id = p.category_id
where p.is_published and not p.is_archived;
create or replace view public.public_product_images as
select i.id, i.product_id, i.storage_path, i.alt_text, i.sort_order, i.is_primary
from public.product_images i join public.products p on p.id = i.product_id
where p.is_published and not p.is_archived and i.rights_verified;
create or replace view public.public_games as
select id, slug, title, description, platform, release_year, developer, publisher,
       minimum_requirements, recommended_requirements, selling_price_lkr, availability,
       license_note, updated_at
from public.games g where g.is_published and not g.is_archived and g.license_verified and g.requirements_verified
  and exists (select 1 from public.game_images i where i.game_id=g.id and i.image_kind='cover' and i.rights_verified);
create or replace view public.public_game_images as
select i.id, i.game_id, i.storage_path, i.image_kind, i.alt_text, i.sort_order
from public.game_images i join public.games g on g.id = i.game_id
where g.is_published and not g.is_archived and i.rights_verified;
create or replace view public.public_repair_board as
select r.tracking_code_hint as ref, 'repair'::text as kind,
       case r.status when 'job_received' then 'received' when 'waiting_customer_approval' then 'approval' when 'waiting_parts' then 'parts' when 'repair_in_progress' then 'repairing' when 'quality_testing' then 'quality' when 'repair_completed' then 'completed' when 'ready_for_collection' then 'ready' else r.status end as stage,
       case r.status when 'job_received' then 0 when 'diagnosing' then 15 when 'waiting_customer_approval' then 25 when 'waiting_parts' then 35 when 'repair_in_progress' then 60 when 'quality_testing' then 80 when 'repair_completed' then 92 when 'ready_for_collection' then 96 when 'collected' then 100 else 0 end::integer as progress,
       'normal'::text as priority, false as assigned, r.date_received as started_on, r.estimated_completion as due_on,
       r.updated_at, null::timestamptz as completed_at,
       (select jsonb_build_object('text',u.public_message,'at',u.created_at) from public.repair_job_updates u where u.repair_job_id=r.id order by u.created_at desc limit 1) as latest_update,
       'other'::text as category, false as demo
from public.repair_jobs r where r.is_public;
create or replace view public.public_software_board as
select p.tracking_code_hint as ref, 'project'::text as kind,
       case p.current_phase when 'project_received' then 'request' when 'requirements_analysis' then 'planning' when 'ui_ux_design' then 'design' when 'development' then 'development' when 'testing' then 'testing' when 'client_review' then 'testing' when 'deployment' then 'deployment' when 'completed' then 'completed' else 'planning' end as stage,
       p.progress_percent as progress, 'normal'::text as priority, false as assigned, p.start_date as started_on, p.expected_completion as due_on,
       p.updated_at, case when p.current_phase='completed' then p.updated_at else null end as completed_at,
       (select jsonb_build_object('text',u.public_message,'at',u.created_at) from public.software_project_updates u where u.software_project_id=p.id order by u.created_at desc limit 1) as latest_update,
       'custom'::text as category, false as demo
from public.software_projects p where p.is_public;
create or replace view public.public_portfolio as
select id,title,summary,tags,year,url,gradient,sort_order from public.portfolio_projects where is_published order by sort_order;
create or replace function public.public_service_stats() returns jsonb
language sql stable security definer set search_path = '' as $$
 select jsonb_build_object(
  'repairsOpen',(select count(*) from public.repair_jobs where status not in ('collected','cancelled')),
  'buildsOpen',(select count(*) from public.software_projects where current_phase not in ('completed','on_hold')),
  'doneThisWeek',(select count(*) from public.repair_jobs where status in ('repair_completed','ready_for_collection','collected') and updated_at >= now()-interval '7 days') + (select count(*) from public.software_projects where current_phase='completed' and updated_at >= now()-interval '7 days'),
  'updatedAt',greatest((select max(updated_at) from public.repair_jobs),(select max(updated_at) from public.software_projects))
 );
$$;

-- Tracking lookups return public progress only, never names, contact details, or internal notes.
create table if not exists public.tracking_lookup_attempts (
  source_hash text not null,
  attempted_at timestamptz not null default now()
);
create index if not exists tracking_attempt_window_idx on public.tracking_lookup_attempts(source_hash, attempted_at desc);
create or replace function public.allow_tracking_lookup(p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare source text; attempts integer;
begin
  source := encode(extensions.digest(coalesce(current_setting('request.headers', true)::jsonb->>'x-forwarded-for','unknown') || ':' || coalesce(p_code,''), 'sha256'),'hex');
  delete from public.tracking_lookup_attempts where attempted_at < now() - interval '15 minutes';
  select count(*) into attempts from public.tracking_lookup_attempts where source_hash = source and attempted_at > now() - interval '15 minutes';
  if attempts >= 12 then return false; end if;
  insert into public.tracking_lookup_attempts(source_hash) values(source);
  return true;
end;
$$;
create or replace function public.track_repair(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare row_data record;
begin
 if length(coalesce(p_code,'')) < 24 or length(p_code) > 120 or not public.allow_tracking_lookup(p_code) then return null; end if;
 select id,tracking_code_hint,status,device_type,device_brand,device_model,date_received,estimated_completion,updated_at into row_data
 from public.repair_jobs where tracking_code_hash = encode(extensions.digest(p_code,'sha256'),'hex') and is_public;
 if not found then return null; end if;
 return jsonb_build_object('id',row_data.id,'ref',row_data.tracking_code_hint,'kind','repair','category','other',
   'stage',case row_data.status when 'job_received' then 'received' when 'waiting_customer_approval' then 'diagnosing' when 'waiting_parts' then 'parts' when 'repair_in_progress' then 'repairing' when 'quality_testing' then 'quality' when 'repair_completed' then 'completed' when 'ready_for_collection' then 'ready' when 'collected' then 'completed' else 'received' end,
   'status',row_data.status,'progress',case row_data.status when 'job_received' then 0 when 'diagnosing' then 15 when 'waiting_customer_approval' then 25 when 'waiting_parts' then 35 when 'repair_in_progress' then 60 when 'quality_testing' then 80 when 'repair_completed' then 92 when 'ready_for_collection' then 96 when 'collected' then 100 else 0 end,
   'title',concat_ws(' ',row_data.device_brand,row_data.device_model),'model',concat_ws(' ',row_data.device_brand,row_data.device_model),'issue','',
   'startedOn',row_data.date_received,'dueOn',row_data.estimated_completion,'updatedAt',row_data.updated_at,
   'completedAt',case when row_data.status in ('repair_completed','ready_for_collection','collected') then row_data.updated_at else null end,
   'latestUpdate',(select jsonb_build_object('text',u.public_message,'at',u.created_at) from public.repair_job_updates u where u.repair_job_id=row_data.id order by u.created_at desc limit 1),
   'updates',(select coalesce(jsonb_agg(jsonb_build_object('text',u.public_message,'at',u.created_at) order by u.created_at desc),'[]'::jsonb) from public.repair_job_updates u where u.repair_job_id=row_data.id));
end;
$$;
create or replace function public.track_software_project(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare row_data record;
begin
 if length(coalesce(p_code,'')) < 24 or length(p_code) > 120 or not public.allow_tracking_lookup(p_code) then return null; end if;
 select id,tracking_code_hint,project_name,project_type,current_phase,progress_percent,start_date,expected_completion,updated_at into row_data
 from public.software_projects where tracking_code_hash = encode(extensions.digest(p_code,'sha256'),'hex') and is_public;
 if not found then return null; end if;
 return jsonb_build_object('id',row_data.id,'ref',row_data.tracking_code_hint,'kind','project','category','custom','title',row_data.project_name,
   'stage',case row_data.current_phase when 'project_received' then 'request' when 'requirements_analysis' then 'planning' when 'ui_ux_design' then 'design' when 'development' then 'development' when 'testing' then 'testing' when 'client_review' then 'testing' when 'deployment' then 'deployment' when 'completed' then 'completed' else 'planning' end,
   'status',row_data.current_phase,'progress',row_data.progress_percent,'startedOn',row_data.start_date,'dueOn',row_data.expected_completion,'updatedAt',row_data.updated_at,
   'completedAt',case when row_data.current_phase='completed' then row_data.updated_at else null end,
   'latestUpdate',(select jsonb_build_object('text',u.public_message,'at',u.created_at) from public.software_project_updates u where u.software_project_id=row_data.id order by u.created_at desc limit 1),
   'updates',(select coalesce(jsonb_agg(jsonb_build_object('text',u.public_message,'at',u.created_at) order by u.created_at desc),'[]'::jsonb) from public.software_project_updates u where u.software_project_id=row_data.id));
end;
$$;
create or replace function public.lookup_warranty(p_reference text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare row_data record;
begin
 if length(coalesce(p_reference,'')) < 24 or length(p_reference) > 120 or not public.allow_tracking_lookup(p_reference) then return null; end if;
 select product_or_device,purchase_or_repair_date,warranty_months,warranty_expiry,warranty_status,public_conditions into row_data
 from public.warranties where reference_hash=encode(extensions.digest(p_reference,'sha256'),'hex');
 if not found then return null; end if;
 return jsonb_build_object('item',row_data.product_or_device,'date',row_data.purchase_or_repair_date,'months',row_data.warranty_months,'expiry',row_data.warranty_expiry,'status',case when row_data.warranty_expiry < current_date and row_data.warranty_status='active' then 'expired' else row_data.warranty_status end,'conditions',row_data.public_conditions);
end;
$$;
revoke all on function public.allow_tracking_lookup(text), public.track_repair(text), public.track_software_project(text), public.lookup_warranty(text) from public;
grant execute on function public.track_repair(text), public.track_software_project(text), public.lookup_warranty(text) to anon, authenticated;

-- RLS on every table reachable through the Data API.
do $$ declare t text; begin
 foreach t in array array['profiles','categories','products','product_images','games','game_images','repair_jobs','repair_job_updates','software_projects','software_project_updates','warranties','website_settings','portfolio_projects','admin_activity_logs','tracking_lookup_attempts'] loop
  execute format('alter table public.%I enable row level security',t);
 end loop;
end $$;
create policy "profiles admin read" on public.profiles for select to authenticated using (id = (select auth.uid()) or public.is_site_admin());
create policy "profiles admin manage" on public.profiles for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "categories public active read" on public.categories for select to anon, authenticated using (is_active);
create policy "categories admin manage" on public.categories for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "products admin manage" on public.products for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "product images admin manage" on public.product_images for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "games admin manage" on public.games for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "game images admin manage" on public.game_images for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "repair jobs admin manage" on public.repair_jobs for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "repair updates admin manage" on public.repair_job_updates for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "software projects admin manage" on public.software_projects for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "software updates admin manage" on public.software_project_updates for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "warranties admin manage" on public.warranties for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "website settings public read" on public.website_settings for select to anon, authenticated using (is_public);
create policy "website settings admin manage" on public.website_settings for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "portfolio public read" on public.portfolio_projects for select to anon, authenticated using (is_published);
create policy "portfolio admin manage" on public.portfolio_projects for all to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
create policy "activity logs admin read" on public.admin_activity_logs for select to authenticated using (public.is_site_admin());
create policy "activity logs admin insert" on public.admin_activity_logs for insert to authenticated with check (public.is_site_admin() and actor_id=(select auth.uid()));
create policy "lookup attempts function only" on public.tracking_lookup_attempts for all to service_role using (true) with check (true);

revoke all on public.profiles, public.products, public.product_images, public.games, public.game_images,
 public.repair_jobs, public.repair_job_updates, public.software_projects, public.software_project_updates,
 public.warranties, public.admin_activity_logs, public.tracking_lookup_attempts, public.portfolio_projects from anon;
revoke all on public.public_repair_board, public.public_software_board from anon, authenticated;
grant select on public.public_catalog, public.public_product_images, public.public_games, public.public_game_images,
 public.public_portfolio to anon, authenticated;
grant execute on function public.public_service_stats() to anon, authenticated;
revoke all on public.public_repair_board, public.public_software_board from anon, authenticated;
grant select, insert, update, delete on public.categories, public.products, public.product_images, public.games, public.game_images,
 public.repair_jobs, public.repair_job_updates, public.software_projects, public.software_project_updates, public.warranties,
 public.website_settings, public.portfolio_projects, public.profiles, public.admin_activity_logs to authenticated;
grant select on public.categories to anon;

-- Storage: marketing images are public read; uploads and mutation require admin RLS.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('game-covers','game-covers',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('game-screenshots','game-screenshots',true,8388608,array['image/jpeg','image/png','image/webp']),
 ('website-assets','website-assets',true,5242880,array['image/jpeg','image/png','image/webp','image/svg+xml']),
 ('private-job-attachments','private-job-attachments',false,8388608,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy "public marketing images read" on storage.objects for select to anon, authenticated using (bucket_id in ('product-images','game-covers','game-screenshots','website-assets'));
create policy "admins upload website assets" on storage.objects for insert to authenticated with check (bucket_id in ('product-images','game-covers','game-screenshots','website-assets','private-job-attachments') and public.is_site_admin());
create policy "admins update website assets" on storage.objects for update to authenticated using (bucket_id in ('product-images','game-covers','game-screenshots','website-assets','private-job-attachments') and public.is_site_admin()) with check (bucket_id in ('product-images','game-covers','game-screenshots','website-assets','private-job-attachments') and public.is_site_admin());
create policy "admins delete website assets" on storage.objects for delete to authenticated using (bucket_id in ('product-images','game-covers','game-screenshots','website-assets','private-job-attachments') and public.is_site_admin());
create policy "admins read private attachments" on storage.objects for select to authenticated using (bucket_id='private-job-attachments' and public.is_site_admin());

-- These views are owned by the migration role and expose only explicit public columns;
-- do not grant anon direct SELECT on private base tables.
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
 foreach t in array array['profiles','products','games','repair_jobs','software_projects','warranties','website_settings','portfolio_projects'] loop
  execute format('drop trigger if exists touch_updated_at on public.%I',t);
  execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()',t);
 end loop;
end $$;
create or replace function public.create_profile_for_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles(id, display_name) values(new.id, coalesce(new.raw_user_meta_data->>'name','')) on conflict(id) do nothing; return new; end $$;
drop trigger if exists bishop_profile_after_auth_signup on auth.users;
create trigger bishop_profile_after_auth_signup after insert on auth.users for each row execute function public.create_profile_for_auth_user();

-- Categories are normalized and upserted by stable slug (safe to re-run).
insert into public.categories(name,slug,department,sort_order) values
 ('Computer Accessories','computer-accessories','computer',0),('Mobile Accessories','mobile-accessories','mobile',0),
 ('Laptop Accessories','laptop-accessories','computer',10),('Desktop Accessories','desktop-accessories','computer',20),('RAM and Memory','ram-memory','computer',30),('SSD and HDD Storage','storage','computer',40),('Keyboards','keyboards','computer',50),('Mouse','mouse','computer',60),('Laptop Chargers','laptop-chargers','computer',70),('Networking Accessories','networking','computer',80),('USB Accessories','usb-accessories','computer',90),('Bluetooth and Wi-Fi Adapters','bluetooth-wifi','computer',100),('Cooling Pads','cooling-pads','computer',110),('Laptop Bags','laptop-bags','computer',120),('Display Cables and Adapters','display-cables','computer',130),('Power Cables','power-cables','computer',140),('Other Computer Accessories','other-computer','computer',150),
 ('Mobile Chargers','mobile-chargers','mobile',10),('Charging Cables','charging-cables','mobile',20),('Earphones and Handsfree','earphones','mobile',30),('Wireless Earbuds','wireless-earbuds','mobile',40),('Power Banks','power-banks','mobile',50),('Mobile Holders','mobile-holders','mobile',60),('Car Chargers','car-chargers','mobile',70),('Gaming Accessories','mobile-gaming-accessories','mobile',80),('OTG Adapters','otg-adapters','mobile',90),('Cable Protectors','cable-protectors','mobile',100),('Other Mobile Accessories','other-mobile','mobile',110)
on conflict(slug) do update set name=excluded.name,department=excluded.department,sort_order=excluded.sort_order;
update public.categories child set parent_id=root.id
from public.categories root
where ((child.department='computer' and root.slug='computer-accessories') or (child.department='mobile' and root.slug='mobile-accessories'))
  and child.slug not in ('computer-accessories','mobile-accessories');

-- Starter PC games intentionally remain unpublished; there are no prices, requirements, or images asserted here.
insert into public.games(slug,title,platform,is_published,license_note) values
 ('gta-v','GTA V','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('gta-iv','GTA IV','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('gta-san-andreas','GTA San Andreas','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('red-dead-redemption-2','Red Dead Redemption 2','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('need-for-speed-most-wanted-2005','Need for Speed Most Wanted (2005)','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('need-for-speed-underground-2','Need for Speed Underground 2','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('need-for-speed-carbon','Need for Speed Carbon','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('need-for-speed-heat','Need for Speed Heat','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('need-for-speed-payback','Need for Speed Payback','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('need-for-speed-unbound','Need for Speed Unbound','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('forza-horizon-4','Forza Horizon 4','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('forza-horizon-5','Forza Horizon 5','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('euro-truck-simulator-2','Euro Truck Simulator 2','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('american-truck-simulator','American Truck Simulator','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('far-cry-3','Far Cry 3','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('far-cry-4','Far Cry 4','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('far-cry-5','Far Cry 5','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('assassins-creed-iv-black-flag','Assassin''s Creed IV: Black Flag','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('call-of-duty-modern-warfare-2019','Call of Duty: Modern Warfare (2019)','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('battlefield-v','Battlefield V','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('watch-dogs-2','Watch Dogs 2','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('the-witcher-3','The Witcher 3','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('minecraft','Minecraft','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.'),
 ('god-of-war-pc','God of War (PC)','PC',false,'Initial catalog proposal; verify legitimate license availability and edition before publishing.')
on conflict(slug) do nothing;
