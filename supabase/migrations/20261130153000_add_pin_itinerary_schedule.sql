-- Add start time and manual ordering for confirmed pins assigned to itinerary days (US-4.4).
alter table public.pins
    add column if not exists start_time text,
    add column if not exists itinerary_order integer;

alter table public.pins drop constraint if exists pins_start_time_format_check;
alter table public.pins
    add constraint pins_start_time_format_check
    check (start_time is null or start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

alter table public.pins drop constraint if exists pins_itinerary_order_non_negative_check;
alter table public.pins
    add constraint pins_itinerary_order_non_negative_check
    check (itinerary_order is null or itinerary_order >= 0);

create index if not exists pins_itinerary_day_order_idx
    on public.pins (itinerary_day_id, start_time, itinerary_order);

-- Keep schedule metadata clean whenever a pin is unassigned from a day (including date unlock).
create or replace function public.clear_pin_schedule_when_unassigned()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if new.itinerary_day_id is null then
        new.start_time := null;
        new.itinerary_order := null;
    end if;
    return new;
end;
$$;

drop trigger if exists pins_clear_schedule_on_unassign on public.pins;
create trigger pins_clear_schedule_on_unassign
    before insert or update on public.pins
    for each row
    execute function public.clear_pin_schedule_when_unassigned();
