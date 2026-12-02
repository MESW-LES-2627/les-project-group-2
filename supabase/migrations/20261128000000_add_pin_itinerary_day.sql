-- Link confirmed pins to trip_itinerary_days so organizers can organize the trip itinerary.
alter table public.pins
    add column if not exists itinerary_day_id uuid references public.trip_itinerary_days(id) on delete set null;

create index if not exists pins_itinerary_day_id_idx
    on public.pins (itinerary_day_id);
