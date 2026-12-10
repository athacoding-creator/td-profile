alter table public.ramadan_campaigns
  add column if not exists calendar_system text not null default 'islamic-umalqura',
  add column if not exists hijri_year integer,
  add column if not exists hijri_start_month integer,
  add column if not exists hijri_start_day integer;

alter table public.ramadan_campaigns
  add constraint ramadan_campaigns_calendar_system_check check (calendar_system in ('islamic-umalqura')),
  add constraint ramadan_campaigns_hijri_start_check check (
    hijri_year is null or (hijri_year between 1300 and 1600 and hijri_start_month = 7 and hijri_start_day between 1 and 30)
  );

comment on column public.ramadan_campaigns.start_date is 'Gregorian index generated from the configured Hijri start date; not the campaign source of truth.';
comment on column public.ramadan_campaigns.hijri_year is 'Hijri year used for the campaign schedule.';
comment on column public.ramadan_campaigns.hijri_start_month is 'Hijri start month; 7 means Rajab.';
comment on column public.ramadan_campaigns.hijri_start_day is 'Hijri start day in Rajab.';
