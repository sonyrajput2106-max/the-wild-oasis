-- Public booking links for The Wild Oasis
-- Run this once in the Supabase SQL editor.
-- It only ADDS a table, a few functions and policies. It does not change
-- your existing tables, data or policies.

-- ---------------------------------------------------------------------------
-- 1. Booking links
-- ---------------------------------------------------------------------------

create table if not exists public.booking_links (
  id bigint generated always as identity primary key,
  token text not null unique,
  "cabinId" bigint not null references public.cabins (id) on delete cascade,
  "created_by" uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  used_at timestamptz,
  note text
);

create index if not exists booking_links_token_idx on public.booking_links (token);

alter table public.booking_links enable row level security;

-- Staff only. No anon access at all.
drop policy if exists "Staff can read booking links" on public.booking_links;
create policy "Staff can read booking links"
  on public.booking_links for select
  to authenticated
  using (true);

drop policy if exists "Staff can create booking links" on public.booking_links;
create policy "Staff can create booking links"
  on public.booking_links for insert
  to authenticated
  with check (true);

drop policy if exists "Staff can delete booking links" on public.booking_links;
create policy "Staff can delete booking links"
  on public.booking_links for delete
  to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- 2. Read a link (anon). Only valid, unused links return a row.
-- ---------------------------------------------------------------------------

create or replace function public.get_booking_link(p_token text)
returns table (
  "cabinId" bigint,
  name text,
  image text,
  description text,
  "regularPrice" int,
  discount int,
  "maxCapacity" int,
  expires_at timestamptz,
  "minBookingLength" int,
  "maxBookingLength" int,
  "breakfastPrice" int
)
language sql
security definer
set search_path = public
as $$
  select
    c.id,
    c.name,
    c.image,
    c.description,
    c."regularPrice",
    c.discount,
    c."maxCapacity",
    l.expires_at,
    s."minBookingLength",
    s."maxBookingLength",
    s."breakfastPrice"
  from booking_links l
  join cabins c on c.id = l."cabinId"
  left join settings s on s.id = 1
  where l.token = p_token
    and l.used_at is null
    and l.expires_at > now()
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- 3. Which dates are already taken for a cabin (anon). Dates only, no guest data.
-- ---------------------------------------------------------------------------

create or replace function public.cabin_unavailable_dates(p_cabin_id bigint)
returns table ("startDate" timestamptz, "endDate" timestamptz)
language sql
security definer
set search_path = public
as $$
  select b."startDate", b."endDate"
  from bookings b
  where b."cabinId" = p_cabin_id
    and coalesce(b.status, '') <> 'checked-out'
    and b."endDate" >= current_date;
$$;

-- ---------------------------------------------------------------------------
-- 4. Create the booking. One transaction, server-side price and checks.
-- ---------------------------------------------------------------------------

create or replace function public.create_public_booking(
  p_token text,
  p_full_name text,
  p_email text,
  p_national_id text,
  p_country text,
  p_country_flag text,
  p_num_guests int,
  p_start_date date,
  p_end_date date,
  p_has_breakfast boolean,
  p_observations text
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link_id bigint;
  v_cabin_id bigint;
  v_max_capacity int;
  v_regular_price int;
  v_discount int;
  v_min_length int;
  v_max_length int;
  v_breakfast_price int;
  v_nights int;
  v_cabin_price int;
  v_extras_price int;
  v_total_price int;
  v_guest_id bigint;
  v_booking_id bigint;
  v_recent int;
begin
  -- input basics
  if coalesce(trim(p_full_name), '') = '' then
    raise exception 'Please enter your full name';
  end if;
  if coalesce(trim(p_email), '') = '' or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Please enter a valid email address';
  end if;
  if p_start_date is null or p_end_date is null then
    raise exception 'Please choose your arrival and departure dates';
  end if;
  if p_start_date < current_date then
    raise exception 'The arrival date cannot be in the past';
  end if;
  if p_end_date <= p_start_date then
    raise exception 'The departure date must be after the arrival date';
  end if;

  -- 1. validate the link and lock the cabin row (serialises bookings per cabin)
  select l.id, l."cabinId"
    into v_link_id, v_cabin_id
  from booking_links l
  where l.token = p_token
    and l.used_at is null
    and l.expires_at > now()
  for update;

  if v_link_id is null then
    raise exception 'This booking link is not valid or has already been used';
  end if;

  select c."maxCapacity", c."regularPrice", c.discount
    into v_max_capacity, v_regular_price, v_discount
  from cabins c
  where c.id = v_cabin_id
  for update;

  if v_max_capacity is null then
    raise exception 'The cabin for this link no longer exists';
  end if;

  -- 2. settings
  select s."minBookingLength", s."maxBookingLength", s."breakfastPrice"
    into v_min_length, v_max_length, v_breakfast_price
  from settings s
  where s.id = 1;

  v_min_length := coalesce(v_min_length, 1);
  v_max_length := coalesce(v_max_length, 90);
  v_breakfast_price := coalesce(v_breakfast_price, 0);

  -- 3. capacity and length
  if p_num_guests is null or p_num_guests < 1 then
    raise exception 'Please enter the number of guests';
  end if;
  if p_num_guests > v_max_capacity then
    raise exception 'Cabin % fits up to % guests', v_cabin_id, v_max_capacity;
  end if;

  v_nights := (p_end_date - p_start_date);

  if v_nights < v_min_length then
    raise exception 'The minimum stay is % nights', v_min_length;
  end if;
  if v_nights > v_max_length then
    raise exception 'The maximum stay is % nights', v_max_length;
  end if;

  -- 4. overlap check
  if exists (
    select 1
    from bookings b
    where b."cabinId" = v_cabin_id
      and coalesce(b.status, '') <> 'checked-out'
      and daterange(b."startDate"::date, b."endDate"::date, '[)')
          && daterange(p_start_date, p_end_date, '[)')
  ) then
    raise exception 'These dates are not available for this cabin. Please pick other dates.';
  end if;

  -- 5. simple anti-spam: same email, 3 bookings in the last hour
  select count(*)
    into v_recent
  from bookings b
  join guests g on g.id = b."guestId"
  where lower(g.email) = lower(p_email)
    and b.created_at > now() - interval '1 hour';

  if v_recent >= 3 then
    raise exception 'Too many bookings from this email. Please try again later.';
  end if;

  -- 6. price on the server (never trust the browser)
  v_cabin_price := v_nights * coalesce(nullif(v_discount, 0), v_regular_price);
  v_extras_price := case
    when p_has_breakfast then v_breakfast_price * v_nights * p_num_guests
    else 0
  end;
  v_total_price := v_cabin_price + v_extras_price;

  -- 7. guest: reuse by email, else create
  select g.id into v_guest_id
  from guests g
  where lower(g.email) = lower(p_email)
  limit 1;

  if v_guest_id is null then
    insert into guests ("fullName", email, "nationalID", nationality, "countryFlag")
    values (
      trim(p_full_name),
      lower(trim(p_email)),
      nullif(trim(p_national_id), ''),
      nullif(trim(p_country), ''),
      nullif(trim(p_country_flag), '')
    )
    returning id into v_guest_id;
  end if;

  -- 8. booking
  insert into bookings (
    "startDate", "endDate", "numNights", "numGuests", status,
    "cabinPrice", "extrasPrice", "totalPrice", "hasBreakfast", "isPaid",
    observations, "cabinId", "guestId"
  )
  values (
    p_start_date::timestamptz,
    p_end_date::timestamptz,
    v_nights,
    p_num_guests,
    'unconfirmed',
    v_cabin_price,
    v_extras_price,
    v_total_price,
    coalesce(p_has_breakfast, false),
    false,
    nullif(trim(p_observations), ''),
    v_cabin_id,
    v_guest_id
  )
  returning id into v_booking_id;

  -- 9. burn the link
  update booking_links set used_at = now() where id = v_link_id;

  return v_booking_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Permissions: anon may only call the three functions above
-- ---------------------------------------------------------------------------

revoke all on function public.get_booking_link(text) from public;
revoke all on function public.cabin_unavailable_dates(bigint) from public;
revoke all on function public.create_public_booking(
  text, text, text, text, text, text, int, date, date, boolean, text
) from public;

grant execute on function public.get_booking_link(text) to anon, authenticated;
grant execute on function public.cabin_unavailable_dates(bigint) to anon, authenticated;
grant execute on function public.create_public_booking(
  text, text, text, text, text, text, int, date, date, boolean, text
) to anon, authenticated;

-- Note: no insert policy on bookings or guests for anon. The function above is
-- the only write path, and it runs as the owner of the database.
