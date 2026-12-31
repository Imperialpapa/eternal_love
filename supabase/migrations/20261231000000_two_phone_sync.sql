-- ============================================================================
-- OUR DAYS — 두 휴대폰 동기화
--
-- Supabase의 SQL Editor에 통째로 붙여 넣고 실행한다. 여러 번 실행해도 된다.
-- 함께 필요한 설정: Authentication → Sign In / Providers → 익명 로그인 허용
--
-- 테이블은 앱에서 직접 읽거나 쓸 수 없다. 아래 함수만 쓸 수 있고, 함수가 매번
-- 로그인한 기기의 커플을 확인한다.
-- ============================================================================

create schema if not exists private;
grant usage on schema private to authenticated;

-- ----------------------------------------------------------------------------
-- 테이블
-- ----------------------------------------------------------------------------

create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  -- 두 사람의 id(앱에서 정한 user-a, user-b 등)
  people text[] not null check (cardinality(people) = 2 and people[1] <> people[2]),
  -- 기록이 저장될 때마다 커지는 번호. 기기는 마지막으로 받은 번호 뒤의 기록만 받아 간다.
  rev bigint not null default 0,
  -- 기록이 차지하는 대략의 크기(글자 수). 무료 데이터베이스가 가득 차지 않게 막는다.
  size bigint not null default 0,
  created_at timestamptz not null default now()
);

-- 기기 한 대가 익명 계정 하나다. 한 사람이 여러 기기를 쓸 수 있다.
create table if not exists public.devices (
  user_id uuid primary key references auth.users (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  person text not null,
  joined_at timestamptz not null default now()
);
create index if not exists devices_couple_id on public.devices (couple_id);

-- 한 사람 자리에 초대 코드는 하나뿐이고, 기기 한 대만 쓸 수 있다.
create table if not exists public.invites (
  code text primary key,
  couple_id uuid not null references public.couples (id) on delete cascade,
  person text not null,
  expires_at timestamptz not null,
  -- 이 코드로 들어온 기기. 응답이 끊겨 다시 시도할 때는 같은 기기만 또 쓸 수 있다.
  used_by uuid references auth.users (id) on delete cascade,
  unique (couple_id, person)
);

create table if not exists public.records (
  couple_id uuid not null references public.couples (id) on delete cascade,
  kind text not null check (kind in (
    'couple', 'users', 'questions', 'answers', 'moods', 'gratitudes',
    'anniversaries', 'messages', 'events', 'memories', 'cultureLogs', 'places',
    'expenses', 'todos', 'notes', 'bucketLists', 'notifications'
  )),
  id text not null check (length(id) between 1 and 100),
  -- null이면 지운 기록. 다른 기기도 지울 수 있도록 자리만 남긴다.
  data jsonb check (jsonb_typeof(data) = 'object' and length(data::text) <= 100000),
  rev bigint not null,
  updated_at timestamptz not null default now(),
  primary key (couple_id, kind, id)
);
create unique index if not exists records_rev on public.records (couple_id, rev);

alter table public.couples enable row level security;
alter table public.devices enable row level security;
alter table public.invites enable row level security;
alter table public.records enable row level security;
revoke all on public.couples, public.devices, public.invites, public.records
  from anon, authenticated;

-- ----------------------------------------------------------------------------
-- 내부 함수
-- ----------------------------------------------------------------------------

create or replace function private.my_couple()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select couple_id from public.devices where user_id = (select auth.uid());
$$;

-- 둘이 함께 고치는 기록이 대부분이지만, 상대방의 답변·기분·메시지·프로필은 바꿀 수 없다.
-- 상대방의 감사 일기에는 공감만 표시할 수 있다.
create or replace function private.may_change(
  person text, kind text, before jsonb, after jsonb
)
returns boolean
language sql immutable set search_path = ''
as $$
  select before is null or coalesce(case kind
    when 'users' then before->>'id' = person
    when 'answers' then before->>'userId' = person
    when 'moods' then before->>'userId' = person
    when 'messages' then before->>'senderId' = person
    when 'gratitudes' then before->>'authorId' = person
      or before - 'likedByPartner' = after - 'likedByPartner'
    else true
  end, false);
$$;

-- 그 사람 자리의 초대 코드를 새로 만든다. 먼저 있던 코드는 쓸 수 없게 된다.
create or replace function private.make_invite(space_id uuid, for_person text)
returns public.invites
language plpgsql set search_path = ''
as $$
declare
  -- 헷갈리는 0, O, 1, I를 뺀 32글자. 여덟 자리면 약 1조 가지다.
  letters constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  random_bytes constant bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  new_code text := '';
  invite public.invites;
  i int;
begin
  -- uuid의 7번째와 9번째 바이트는 일부가 정해져 있어 쓰지 않는다.
  foreach i in array array[0, 1, 2, 3, 4, 5, 10, 11] loop
    new_code := new_code
      || substr(letters, (get_byte(random_bytes, i) & 31) + 1, 1);
  end loop;

  insert into public.invites (code, couple_id, person, expires_at)
    values (new_code, space_id, for_person, now() + interval '1 day')
    on conflict (couple_id, person)
      do update set code = excluded.code, expires_at = excluded.expires_at, used_by = null
    returning * into invite;
  return invite;
end;
$$;

-- 연결된 기기를 모두 잃어버려 초대 코드를 받을 곳이 없을 때, 서버 관리자가 SQL Editor에서 쓴다.
--   select * from private.rescue_codes();
create or replace function private.rescue_codes()
returns table (nickname text, code text)
language sql set search_path = ''
as $$
  select r.data->>'nickname', (private.make_invite(c.id, p.person)).code
  from public.couples c
  cross join unnest(c.people) as p (person)
  left join public.records r
    on r.couple_id = c.id and r.kind = 'users' and r.id = p.person;
$$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_couple() to authenticated;

-- ----------------------------------------------------------------------------
-- 앱이 부르는 함수
-- ----------------------------------------------------------------------------

-- 우리 공간을 만들고 이 기기를 연결한다.
create or replace function public.create_couple(me text, partner text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  -- 앱 주소를 아는 사람은 누구나 이 함수를 부를 수 있다. 공간을 하나만 두면, 두 사람이
  -- 연결한 뒤에는 다른 사람이 이 서버에 아무것도 저장할 수 없다.
  max_couples constant int := 1;
  new_id uuid;
begin
  -- 응답을 받지 못해 다시 부르거나, 상대방의 공간에 들어가다 만 기기일 수 있다.
  perform public.leave_couple();

  if (select count(*) from public.couples) >= max_couples then
    raise exception 'taken';
  end if;
  insert into public.couples (people) values (array[me, partner])
    returning id into new_id;
  insert into public.devices (user_id, couple_id, person)
    values ((select auth.uid()), new_id, me);
  return new_id;
end;
$$;

-- 상대방(또는 내 다른 기기)이 들어올 때 쓰는 코드를 만든다. 하루 동안 기기 한 대만 쓸 수 있다.
-- 아직 쓰지 않은 코드가 있으면 그것을 돌려준다. renew가 참이면 버리고 새로 만든다.
create or replace function public.create_invite(for_person text, renew boolean default false)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  space public.couples;
  invite public.invites;
begin
  select * into space from public.couples where id = private.my_couple();
  if not found then raise exception 'not_connected'; end if;
  if for_person <> all (space.people) then raise exception 'bad_person'; end if;

  select * into invite from public.invites
    where couple_id = space.id and person = for_person
      and used_by is null and expires_at > now() + interval '1 hour';
  if not found or renew then
    invite := private.make_invite(space.id, for_person);
  end if;
  return json_build_object('code', invite.code, 'expiresAt', invite.expires_at);
end;
$$;

-- 초대 코드로 이 기기를 연결한다.
create or replace function public.join_couple(invite_code text)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  device constant uuid := (select auth.uid());
  invite public.invites;
  old_id uuid;
begin
  update public.invites set used_by = device
    where code = upper(regexp_replace(invite_code, '[^0-9A-Za-z]', '', 'g'))
      and expires_at > now()
      and (used_by is null or used_by = device)
    returning * into invite;
  if not found then raise exception 'bad_code'; end if;
  if exists (
    select 1 from public.devices
    where user_id = device and couple_id = invite.couple_id and person <> invite.person
  ) then
    raise exception 'same_device';
  end if;

  select couple_id into old_id from public.devices where user_id = device;
  insert into public.devices (user_id, couple_id, person)
    values (device, invite.couple_id, invite.person)
    on conflict (user_id) do update
      set couple_id = excluded.couple_id, person = excluded.person, joined_at = now();
  -- 이 기기만 있던 공간에서 옮겨 왔다면, 이제 아무도 열 수 없으므로 지운다.
  delete from public.couples c where c.id = old_id
    and not exists (select 1 from public.devices where couple_id = old_id);
  -- 다른 기기에 새로 연결됐다고 알린다.
  update public.couples set rev = rev + 1 where id = invite.couple_id;
  return json_build_object('coupleId', invite.couple_id, 'person', invite.person);
end;
$$;

-- 이 기기의 변경을 올리고, since 뒤에 바뀐 기록을 받는다.
-- changes: [{"kind": "...", "id": "...", "data": {...} 또는 null}]
create or replace function public.sync(since bigint, changes jsonb default '[]')
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  me public.devices;
  next_rev bigint;
  next_size bigint;
  change jsonb;
  old public.records;
  new_data jsonb;
  hidden record;
  rejected jsonb := '[]';
  page constant int := 500;
  rows json;
  row_count int;
  last_rev bigint;
begin
  select * into me from public.devices where user_id = (select auth.uid());
  if not found then raise exception 'not_connected'; end if;

  if jsonb_array_length(changes) > page then raise exception 'too_many'; end if;
  if jsonb_array_length(changes) > 0 then
    -- 같은 커플의 저장을 한 줄로 세운다. 번호 순서와 저장이 끝나는 순서가 같아야
    -- 다른 기기가 번호를 건너뛰어 기록을 놓치는 일이 없다.
    select rev, size into next_rev, next_size
      from public.couples where id = me.couple_id for update;

    for change in select value from jsonb_array_elements(changes) loop
      new_data := nullif(change->'data', 'null'::jsonb);
      select * into old from public.records
        where couple_id = me.couple_id
          and kind = change->>'kind' and id = change->>'id';
      if found then
        -- 그사이 다른 기기가 바꿨다. 아래에서 받아 가 합친 뒤 다시 올린다.
        continue when old.rev > since;
        if not private.may_change(me.person, old.kind, old.data, new_data) then
          rejected := rejected || jsonb_build_array(change - 'data');
          continue;
        end if;
      end if;

      next_rev := next_rev + 1;
      -- 내용이 없는 줄도 자리를 차지하므로 한 줄에 200자를 더한다.
      next_size := next_size + coalesce(length(new_data::text), 0)
        - coalesce(length(old.data::text), 0)
        + case when old.id is null then 200 else 0 end;
      insert into public.records (couple_id, kind, id, data, rev)
        values (me.couple_id, change->>'kind', change->>'id', new_data, next_rev)
        on conflict (couple_id, kind, id) do update
          set data = excluded.data, rev = excluded.rev, updated_at = now();

      -- 내가 답했으니 가려 두었던 상대방의 답을 다시 보낸다.
      if change->>'kind' = 'answers' and new_data is not null then
        for hidden in
          select id from public.records
          where couple_id = me.couple_id and kind = 'answers'
            and data->>'questionId' = new_data->>'questionId'
            and data->>'userId' <> new_data->>'userId'
        loop
          next_rev := next_rev + 1;
          update public.records set rev = next_rev
            where couple_id = me.couple_id and kind = 'answers' and id = hidden.id;
        end loop;
      end if;
    end loop;

    if next_size > 100000000 then raise exception 'full'; end if;
    update public.couples set rev = next_rev, size = next_size where id = me.couple_id;
  end if;

  select json_agg(json_build_object('kind', r.kind, 'id', r.id, 'data',
      -- 오늘의 질문은 둘 다 답해야 열린다. 그 전에는 답했다는 사실만 알려 준다.
      case when r.kind = 'answers' and r.data->>'userId' <> me.person and not exists (
        select 1 from public.records mine
        where mine.couple_id = me.couple_id and mine.kind = 'answers'
          and mine.data->>'userId' = me.person
          and mine.data->>'questionId' = r.data->>'questionId'
      )
      then r.data || '{"content": "", "hidden": true}'
      else r.data end) order by r.rev),
    count(*), max(r.rev)
    into rows, row_count, last_rev
    from (
      select * from public.records
      where couple_id = me.couple_id and rev > since
        -- 처음 받는 기기에는 이미 지운 기록을 알릴 필요가 없다.
        and (since > 0 or data is not null)
      order by rev limit page
    ) r;

  return json_build_object(
    'rev', coalesce(last_rev, since),
    'more', row_count = page,
    'records', coalesce(rows, '[]'::json),
    'rejected', rejected,
    'devices', (
      select json_object_agg(person, n) from (
        select person, count(*) as n from public.devices
        where couple_id = me.couple_id group by person
      ) d
    )
  );
end;
$$;

-- 이 기기의 연결을 끊는다. 마지막 기기였다면 서버의 기록도 모두 지운다.
create or replace function public.leave_couple()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  left_id constant uuid := private.my_couple();
begin
  -- 두 기기가 동시에 끊으면 서로를 남은 기기로 보고 기록을 남겨 두게 되므로 한 줄로 세운다.
  perform 1 from public.couples where id = left_id for update;
  delete from public.devices where user_id = (select auth.uid());
  delete from public.couples c where c.id = left_id
    and not exists (select 1 from public.devices where couple_id = left_id);
  update public.couples set rev = rev + 1 where id = left_id;
end;
$$;

-- 그 사람의 기기를 이 기기만 빼고 모두 끊는다. 휴대폰을 잃어버렸거나 초대 코드를 잘못 보냈을 때 쓴다.
create or replace function public.remove_devices(of_person text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me public.devices;
begin
  select * into me from public.devices where user_id = (select auth.uid());
  if not found then raise exception 'not_connected'; end if;
  delete from public.devices
    where couple_id = me.couple_id and person = of_person and user_id <> me.user_id;
  -- 끊은 기기가 남은 코드로 다시 들어오지 못하게 한다.
  delete from public.invites where couple_id = me.couple_id;
  update public.couples set rev = rev + 1 where id = me.couple_id;
end;
$$;

revoke execute on function
  public.create_couple(text, text),
  public.create_invite(text, boolean),
  public.join_couple(text),
  public.sync(bigint, jsonb),
  public.leave_couple(),
  public.remove_devices(text)
  from public, anon;
grant execute on function
  public.create_couple(text, text),
  public.create_invite(text, boolean),
  public.join_couple(text),
  public.sync(bigint, jsonb),
  public.leave_couple(),
  public.remove_devices(text)
  to authenticated;

-- ----------------------------------------------------------------------------
-- 새 기록이 있다는 신호 (Realtime)
-- 기록 내용이 아니라 커플의 rev 번호만 전달된다.
-- ----------------------------------------------------------------------------

grant select on public.couples to authenticated;
drop policy if exists "연결된 기기만 본다" on public.couples;
create policy "연결된 기기만 본다" on public.couples
  for select to authenticated using (id = (select private.my_couple()));

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'couples'
  ) then
    alter publication supabase_realtime add table public.couples;
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 사진 (Storage)
-- 파일 이름은 "커플 id/사진 키"이고, 그 커플의 기기만 읽고 쓸 수 있다.
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos', 'photos', false, 5242880, array['image/*'])
  on conflict (id) do update
    set public = false,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "우리 사진 보기" on storage.objects;
create policy "우리 사진 보기" on storage.objects
  for select to authenticated using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select private.my_couple())::text
  );

drop policy if exists "우리 사진 올리기" on storage.objects;
create policy "우리 사진 올리기" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select private.my_couple())::text
  );

drop policy if exists "우리 사진 지우기" on storage.objects;
create policy "우리 사진 지우기" on storage.objects
  for delete to authenticated using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select private.my_couple())::text
  );
