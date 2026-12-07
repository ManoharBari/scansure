-- ScanSure Module 1: Initial Database Schema, RLS Policies, and Storage Bucket

-- 1. Tables

create table if not exists public.inspections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  inspection_no serial,
  product_name text,
  notes text,
  is_imported boolean not null default false,
  exemption_notes text,
  status text not null default 'draft',
  created_at timestamptz not null default now()
);

create table if not exists public.label_images (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references public.inspections(id) on delete cascade,
  storage_path text not null,
  side text not null check (side in ('front', 'back', 'other')),
  created_at timestamptz not null default now()
);

create table if not exists public.extracted_declarations (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references public.inspections(id) on delete cascade,
  field_key text not null check (
    field_key in (
      'generic_name',
      'responsible_person',
      'net_quantity',
      'date_marking',
      'mrp',
      'consumer_care',
      'origin'
    )
  ),
  value text,
  status text not null check (status in ('detected', 'unclear', 'not_detected')),
  confidence numeric,
  created_at timestamptz not null default now()
);

create table if not exists public.reviewed_declarations (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references public.inspections(id) on delete cascade,
  field_key text not null check (
    field_key in (
      'generic_name',
      'responsible_person',
      'net_quantity',
      'date_marking',
      'mrp',
      'consumer_care',
      'origin'
    )
  ),
  value text,
  reviewed_at timestamptz not null default now(),
  unique (inspection_id, field_key)
);

create table if not exists public.screening_results (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references public.inspections(id) on delete cascade,
  rule_id text not null,
  rule_title text not null,
  result text not null check (
    result in ('compliant', 'missing', 'unclear', 'manual_review')
  ),
  message text,
  created_at timestamptz not null default now()
);

-- 2. Indexes

create index if not exists idx_inspections_user_id
  on public.inspections(user_id);

create index if not exists idx_label_images_inspection_id
  on public.label_images(inspection_id);

create index if not exists idx_extracted_declarations_inspection_id
  on public.extracted_declarations(inspection_id);

create index if not exists idx_reviewed_declarations_inspection_id
  on public.reviewed_declarations(inspection_id);

create index if not exists idx_screening_results_inspection_id
  on public.screening_results(inspection_id);

-- 3. Row Level Security (RLS)

alter table public.inspections enable row level security;
alter table public.label_images enable row level security;
alter table public.extracted_declarations enable row level security;
alter table public.reviewed_declarations enable row level security;
alter table public.screening_results enable row level security;

-- inspections policies
create policy "Users can view own inspections"
  on public.inspections for select
  using (auth.uid() = user_id);

create policy "Users can create own inspections"
  on public.inspections for insert
  with check (auth.uid() = user_id);

create policy "Users can update own inspections"
  on public.inspections for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own inspections"
  on public.inspections for delete
  using (auth.uid() = user_id);

-- label_images policies
create policy "Users can view own label images"
  on public.label_images for select
  using (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

create policy "Users can insert own label images"
  on public.label_images for insert
  with check (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

create policy "Users can update own label images"
  on public.label_images for update
  using (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

create policy "Users can delete own label images"
  on public.label_images for delete
  using (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

-- extracted_declarations policies
create policy "Users can view own extracted declarations"
  on public.extracted_declarations for select
  using (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

create policy "Users can insert own extracted declarations"
  on public.extracted_declarations for insert
  with check (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

create policy "Users can update own extracted declarations"
  on public.extracted_declarations for update
  using (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

create policy "Users can delete own extracted declarations"
  on public.extracted_declarations for delete
  using (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

-- reviewed_declarations policies
create policy "Users can view own reviewed declarations"
  on public.reviewed_declarations for select
  using (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

create policy "Users can insert own reviewed declarations"
  on public.reviewed_declarations for insert
  with check (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

create policy "Users can update own reviewed declarations"
  on public.reviewed_declarations for update
  using (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

create policy "Users can delete own reviewed declarations"
  on public.reviewed_declarations for delete
  using (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

-- screening_results policies
create policy "Users can view own screening results"
  on public.screening_results for select
  using (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

create policy "Users can insert own screening results"
  on public.screening_results for insert
  with check (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

create policy "Users can update own screening results"
  on public.screening_results for update
  using (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

create policy "Users can delete own screening results"
  on public.screening_results for delete
  using (
    exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.user_id = auth.uid()
    )
  );

-- 4. Private Storage Bucket & Policies

insert into storage.buckets (id, name, public)
values ('label-images', 'label-images', false)
on conflict (id) do nothing;

create policy "Users can read own label images in storage"
  on storage.objects for select
  using (
    bucket_id = 'label-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can upload own label images to storage"
  on storage.objects for insert
  with check (
    bucket_id = 'label-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can update own label images in storage"
  on storage.objects for update
  using (
    bucket_id = 'label-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'label-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete own label images from storage"
  on storage.objects for delete
  using (
    bucket_id = 'label-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 5. Table & Sequence Grants for Authenticated Users (required alongside RLS)

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on
  public.inspections,
  public.label_images,
  public.extracted_declarations,
  public.reviewed_declarations,
  public.screening_results
to authenticated;

grant usage, select on all sequences in schema public to authenticated;
