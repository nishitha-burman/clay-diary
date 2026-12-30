-- Keep clay_private out of PostgREST's exposed schemas. Only the three
-- invoker functions below belong to the public API. No privileged functions.
create schema clay_private;
revoke all on schema clay_private from public, anon;
grant usage on schema clay_private to authenticated;

create table clay_private.shelves (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  pieces jsonb not null check (
    jsonb_typeof(pieces) = 'array' and jsonb_array_length(pieces) <= 500
    and octet_length(pieces::text) <= 1048576
  )
);
create table clay_private.photos (
  owner_id uuid not null default auth.uid() references clay_private.shelves on delete cascade,
  id uuid not null,
  original bytea not null check (octet_length(original) between 2 and 3145728),
  preview bytea not null check (octet_length(preview) between 2 and 358400),
  primary key (owner_id, id)
);
alter table clay_private.shelves enable row level security;
alter table clay_private.photos enable row level security;

create policy own_diary on clay_private.shelves for all to authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') = 'false')
  with check (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') = 'false');
create policy own_photos on clay_private.photos for all to authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') = 'false')
  with check (owner_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') = 'false');
revoke all on clay_private.shelves, clay_private.photos from public, anon, authenticated;
grant select, insert, update on clay_private.shelves to authenticated;
grant select, insert, update, delete on clay_private.photos to authenticated;

create function public.clay_read() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('revision', revision, 'pieces', pieces)
    from clay_private.shelves where owner_id = (select auth.uid())
$$;

create function public.clay_image(photo uuid, large boolean, expected uuid) returns text
language sql stable security invoker set search_path = '' as $$
  select replace(encode(case when large then p.original else p.preview end, 'base64'), chr(10), '')
    from clay_private.photos p join clay_private.shelves s using (owner_id)
    where p.owner_id = (select auth.uid()) and p.id = photo and s.revision = expected
$$;

-- One transaction for the whole edit, including pruning and replacing photos.
-- The conditional update locks this shelf and rejects a stale snapshot. Two
-- first saves also race safely, even if the last piece has been deleted.
create function public.clay_write(expected uuid, entries jsonb, additions jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  who uuid := auth.uid();
  next_revision uuid;
  wanted uuid[];
  bytes_used bigint;
begin
  if expected is null then
    insert into clay_private.shelves (pieces) values (entries)
      on conflict (owner_id) do nothing returning revision into next_revision;
  else
    update clay_private.shelves set pieces = entries, revision = gen_random_uuid()
      where owner_id = who and revision = expected returning revision into next_revision;
  end if;
  if next_revision is null then
    raise sqlstate 'PT409' using message = 'Shelf changed';
  end if;

  select array(
    select jsonb_array_elements_text(e.value->'photos')::uuid
      from jsonb_array_elements(entries) as p
      cross join lateral jsonb_each((p->'history') || jsonb_build_object('broken',p->'broken')) e
  ) into wanted;

  delete from clay_private.photos where owner_id = who and not (id = any(wanted));
  insert into clay_private.photos (id, original, preview)
    select a.id, decode(a.image,'base64'), decode(a.thumb,'base64')
      from jsonb_to_recordset(additions) as a(id uuid, image text, thumb text)
      where a.id = any(wanted)
    on conflict (owner_id,id) do update
      set original = excluded.original, preview = excluded.preview;

  if cardinality(wanted) <> (select count(*) from clay_private.photos where owner_id = who)
     or exists (select 1 from unnest(wanted) w where w is null) then
    raise sqlstate 'PT422' using message = 'Missing or repeated photo';
  end if;
  select sum(octet_length(original) + octet_length(preview)) into bytes_used
    from clay_private.photos where owner_id = who;
  if bytes_used > 25165824 then
    raise sqlstate 'PT413' using message = 'Photo limit reached';
  end if;
  return next_revision;
end
$$;
revoke all on function public.clay_read(), public.clay_image(uuid,boolean,uuid),
  public.clay_write(uuid,jsonb,jsonb) from public, anon;
grant execute on function public.clay_read(), public.clay_image(uuid,boolean,uuid),
  public.clay_write(uuid,jsonb,jsonb) to authenticated;
