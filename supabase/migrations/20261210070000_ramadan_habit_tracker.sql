-- Ramadan Habit Tracker: campaign configuration and participant-owned progress.
create table public.ramadan_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  start_date date not null,
  end_date date not null,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ramadan_campaigns_exactly_90_days check (end_date = start_date + 89),
  constraint ramadan_campaigns_valid_dates check (end_date >= start_date)
);
create unique index ramadan_campaigns_one_active on public.ramadan_campaigns (is_active) where is_active;

create table public.ramadan_checklist_items (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.ramadan_campaigns(id) on delete cascade,
  goal text not null check (goal in ('quran', 'prayer', 'fasting', 'charity')),
  title_id text not null,
  title_en text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index ramadan_checklist_items_campaign_idx on public.ramadan_checklist_items(campaign_id, goal, sort_order);

create table public.ramadan_participants (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.ramadan_campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  goals text[] not null,
  started_at timestamptz not null default now(),
  constraint ramadan_participants_one_per_campaign unique (campaign_id, user_id),
  constraint ramadan_participants_id_campaign_user_key unique (id, campaign_id, user_id),
  constraint ramadan_participants_goals_count check (cardinality(goals) between 1 and 3),
  constraint ramadan_participants_valid_goals check (goals <@ array['quran', 'prayer', 'fasting', 'charity']::text[])
);
create index ramadan_participants_user_idx on public.ramadan_participants(user_id, campaign_id);

create table public.ramadan_daily_progress (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null,
  campaign_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  progress_date date not null,
  completed_item_ids uuid[] not null default '{}',
  is_udzur boolean not null default false,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ramadan_daily_progress_one_per_day unique (participant_id, progress_date),
  constraint ramadan_daily_progress_owner_match foreign key (participant_id, campaign_id, user_id)
    references public.ramadan_participants(id, campaign_id, user_id) on delete cascade
);
create index ramadan_daily_progress_user_date_idx on public.ramadan_daily_progress(user_id, progress_date);

revoke all on public.ramadan_campaigns from anon, authenticated;
revoke all on public.ramadan_checklist_items from anon, authenticated;
revoke all on public.ramadan_participants from anon, authenticated;
revoke all on public.ramadan_daily_progress from anon, authenticated;
grant select on public.ramadan_campaigns to authenticated;
grant select on public.ramadan_checklist_items to authenticated;
grant select, insert, update on public.ramadan_participants to authenticated;
grant select, insert, update on public.ramadan_daily_progress to authenticated;
grant insert, update, delete on public.ramadan_campaigns to authenticated;
grant insert, update, delete on public.ramadan_checklist_items to authenticated;

alter table public.ramadan_campaigns enable row level security;
alter table public.ramadan_checklist_items enable row level security;
alter table public.ramadan_participants enable row level security;
alter table public.ramadan_daily_progress enable row level security;

create policy "authenticated users can view active campaigns" on public.ramadan_campaigns for select to authenticated using (is_active or has_role(auth.uid(), 'admin'));
create policy "admins manage campaigns" on public.ramadan_campaigns for all to authenticated using (has_role(auth.uid(), 'admin')) with check (has_role(auth.uid(), 'admin'));
create policy "authenticated users view active checklist" on public.ramadan_checklist_items for select to authenticated using (exists (select 1 from public.ramadan_campaigns c where c.id = campaign_id and c.is_active) or has_role(auth.uid(), 'admin'));
create policy "admins manage checklist" on public.ramadan_checklist_items for all to authenticated using (has_role(auth.uid(), 'admin')) with check (has_role(auth.uid(), 'admin'));
create policy "participants own their journey" on public.ramadan_participants for select to authenticated using (user_id = auth.uid() or has_role(auth.uid(), 'admin'));
create policy "participants start their own journey" on public.ramadan_participants for insert to authenticated with check (user_id = auth.uid() and cardinality(goals) between 1 and 3);
create policy "participants update their own goals" on public.ramadan_participants for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and cardinality(goals) between 1 and 3);
create policy "owners read daily progress" on public.ramadan_daily_progress for select to authenticated using (user_id = auth.uid() or has_role(auth.uid(), 'admin'));
create policy "owners write daily progress" on public.ramadan_daily_progress for insert to authenticated with check (user_id = auth.uid());
create policy "owners update daily progress" on public.ramadan_daily_progress for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "admins view daily progress" on public.ramadan_daily_progress for select to authenticated using (has_role(auth.uid(), 'admin'));

create or replace function public.validate_ramadan_daily_progress()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  participant_goals text[];
  campaign_start date;
begin
  select p.goals, c.start_date
    into participant_goals, campaign_start
    from public.ramadan_participants p
    join public.ramadan_campaigns c on c.id = p.campaign_id
   where p.id = new.participant_id and p.campaign_id = new.campaign_id and p.user_id = new.user_id;
  if participant_goals is null then
    raise exception 'Invalid Ramadan participant';
  end if;
  if new.progress_date < campaign_start or new.progress_date > campaign_start + 89 then
    raise exception 'Progress date is outside the 90-day campaign';
  end if;
  if new.is_udzur and cardinality(new.completed_item_ids) > 0 then
    raise exception 'Excused days cannot contain completed items';
  end if;
  if exists (
    select 1 from unnest(new.completed_item_ids) as item_id
    where not exists (
      select 1 from public.ramadan_checklist_items i
       where i.id = item_id and i.campaign_id = new.campaign_id
         and i.is_active and i.goal = any(participant_goals)
    )
  ) then
    raise exception 'Progress contains an invalid checklist item';
  end if;
  return new;
end;
$$;
create trigger ramadan_daily_progress_validate before insert or update on public.ramadan_daily_progress
for each row execute function public.validate_ramadan_daily_progress();

create or replace function public.set_ramadan_updated_at()
returns trigger language plpgsql security invoker set search_path = public as $$
begin new.updated_at = now(); return new; end; $$;
create trigger ramadan_campaigns_updated_at before update on public.ramadan_campaigns for each row execute function public.set_ramadan_updated_at();
create trigger ramadan_daily_progress_updated_at before update on public.ramadan_daily_progress for each row execute function public.set_ramadan_updated_at();
