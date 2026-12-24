-- Yankee AI Academy database (Supabase / Postgres).
-- Run once in the Supabase SQL editor, then run seed_courses.sql.
-- Security model:
--   * Everyone who signs up is a learner. Only an admin can make someone a trainer or admin (set_role).
--   * Learners see and change only their own rows. Trainers and admins can see learners' progress and review projects.
--   * Certificates are issued only by issue_certificate(), which checks the work is done. Anyone can verify one by code.

create extension if not exists pgcrypto;

-- ---------- Profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 80),
  role text not null default 'learner' check (role in ('learner', 'trainer', 'admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('trainer', 'admin'));
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- New account -> learner profile. The role sent by the browser is ignored on purpose.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, left(coalesce(trim(new.raw_user_meta_data ->> 'full_name'), ''), 80), 'learner')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Nobody changes their own role (or id) by editing their profile. set_role() is the only way.
create or replace function public.guard_profile() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.id <> old.id then raise exception 'id cannot change'; end if;
  -- Requests from the app run as 'authenticated'; set_role() and the SQL editor run as the database owner.
  if new.role <> old.role and current_user in ('authenticated', 'anon') then
    raise exception 'role can only be changed by an admin';
  end if;
  return new;
end $$;
drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles
  for each row execute function public.guard_profile();

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid() or public.is_staff());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- no insert or delete policies: rows come from the signup trigger and go with the account

-- ---------- Courses (titles and lesson counts; lesson text lives in the app) ----------
create table if not exists public.courses (
  id text primary key,
  title text not null,
  lesson_count int not null check (lesson_count > 0)
);
alter table public.courses enable row level security;
drop policy if exists courses_read on public.courses;
create policy courses_read on public.courses for select using (true);

-- ---------- Lesson progress ----------
create table if not exists public.lesson_progress (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  course_id text not null references public.courses (id),
  lesson_index int not null check (lesson_index >= 0),
  completed_at timestamptz not null default now(),
  primary key (user_id, course_id, lesson_index)
);
alter table public.lesson_progress enable row level security;

create or replace function public.check_lesson_index() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.lesson_index >= (select lesson_count from public.courses where id = new.course_id) then
    raise exception 'no such lesson';
  end if;
  return new;
end $$;
drop trigger if exists check_lesson_index on public.lesson_progress;
create trigger check_lesson_index before insert on public.lesson_progress
  for each row execute function public.check_lesson_index();

drop policy if exists progress_read on public.lesson_progress;
create policy progress_read on public.lesson_progress for select to authenticated using (user_id = auth.uid() or public.is_staff());
drop policy if exists progress_insert on public.lesson_progress;
create policy progress_insert on public.lesson_progress for insert to authenticated with check (user_id = auth.uid());
drop policy if exists progress_delete on public.lesson_progress;
create policy progress_delete on public.lesson_progress for delete to authenticated using (user_id = auth.uid());

-- ---------- Project submissions ----------
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  course_id text not null references public.courses (id),
  url text not null check (char_length(url) <= 500 and url ~* '^https?://'),
  note text not null default '' check (char_length(note) <= 2000),
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'changes_requested')),
  feedback text check (char_length(feedback) <= 2000),
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.submissions enable row level security;
drop policy if exists subs_read on public.submissions;
create policy subs_read on public.submissions for select to authenticated using (user_id = auth.uid() or public.is_staff());
drop policy if exists subs_insert on public.submissions;
create policy subs_insert on public.submissions for insert to authenticated
  with check (user_id = auth.uid() and status = 'submitted' and feedback is null and reviewed_by is null and reviewed_at is null);
-- no update or delete policies: reviews go through review_submission()

create or replace function public.review_submission(sub_id uuid, new_status text, new_feedback text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'trainers only'; end if;
  if new_status not in ('approved', 'changes_requested') then raise exception 'bad status'; end if;
  update public.submissions
     set status = new_status, feedback = left(coalesce(new_feedback, ''), 2000), reviewed_by = auth.uid(), reviewed_at = now()
   where id = sub_id;
end $$;

-- ---------- Certificates ----------
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 10)),
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id text not null references public.courses (id),
  name text not null,
  issued_at timestamptz not null default now(),
  unique (user_id, course_id)
);
alter table public.certificates enable row level security;
drop policy if exists certs_read on public.certificates;
create policy certs_read on public.certificates for select to authenticated using (user_id = auth.uid() or public.is_staff());
-- no insert/update/delete policies: issue_certificate() is the only way in

create or replace function public.issue_certificate(course text)
returns public.certificates language plpgsql security definer set search_path = public as $$
declare
  need int; done int; nm text; c public.certificates;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select lesson_count into need from public.courses where id = course;
  if need is null then raise exception 'no such course'; end if;
  select count(*) into done from public.lesson_progress where user_id = auth.uid() and course_id = course;
  if done < need then raise exception 'finish every lesson first'; end if;
  if not exists (select 1 from public.submissions where user_id = auth.uid() and course_id = course) then
    raise exception 'submit the project first';
  end if;
  select nullif(trim(full_name), '') into nm from public.profiles where id = auth.uid();
  if nm is null then raise exception 'add your name in Account first'; end if;
  insert into public.certificates (user_id, course_id, name) values (auth.uid(), course, nm)
  on conflict (user_id, course_id) do nothing;
  select * into c from public.certificates where user_id = auth.uid() and course_id = course;
  return c;
end $$;

-- Public check: anyone with the code sees the name, course, date and whether a trainer approved the project.
create or replace function public.verify_certificate(cert_code text)
returns table (name text, course_id text, course_title text, issued_at timestamptz, project_approved boolean)
language sql stable security definer set search_path = public as $$
  select c.name, c.course_id, co.title, c.issued_at,
         exists (select 1 from public.submissions s where s.user_id = c.user_id and s.course_id = c.course_id and s.status = 'approved')
    from public.certificates c join public.courses co on co.id = c.course_id
   where c.code = upper(trim(cert_code));
$$;

-- ---------- Tracks and track certificates ----------
-- A track (e.g. "AI at Work") is an ordered set of courses. Finishing every course in a track
-- (holding each course certificate) earns a track certificate. Seeded by seed_courses.sql.
create table if not exists public.tracks (
  id text primary key,
  name text not null
);
create table if not exists public.track_courses (
  track_id text not null references public.tracks (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  position int not null default 0,
  primary key (track_id, course_id)
);
alter table public.tracks enable row level security;
alter table public.track_courses enable row level security;
drop policy if exists tracks_read on public.tracks;
create policy tracks_read on public.tracks for select using (true);
drop policy if exists track_courses_read on public.track_courses;
create policy track_courses_read on public.track_courses for select using (true);

create table if not exists public.track_certificates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('T' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 9))),
  user_id uuid not null references public.profiles (id) on delete cascade,
  track_id text not null references public.tracks (id),
  name text not null,
  issued_at timestamptz not null default now(),
  unique (user_id, track_id)
);
alter table public.track_certificates enable row level security;
drop policy if exists track_certs_read on public.track_certificates;
create policy track_certs_read on public.track_certificates for select to authenticated using (user_id = auth.uid() or public.is_staff());
-- no insert/update/delete policies: issue_track_certificate() is the only way in

create or replace function public.issue_track_certificate(track text)
returns public.track_certificates language plpgsql security definer set search_path = public as $$
declare
  missing int; nm text; c public.track_certificates;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if not exists (select 1 from public.track_courses where track_id = track) then raise exception 'no such track'; end if;
  select count(*) into missing from public.track_courses tc
   where tc.track_id = track
     and not exists (select 1 from public.certificates ce where ce.user_id = auth.uid() and ce.course_id = tc.course_id);
  if missing > 0 then raise exception 'finish every course in this track first'; end if;
  select nullif(trim(full_name), '') into nm from public.profiles where id = auth.uid();
  if nm is null then raise exception 'add your name in Account first'; end if;
  insert into public.track_certificates (user_id, track_id, name) values (auth.uid(), track, nm)
  on conflict (user_id, track_id) do nothing;
  select * into c from public.track_certificates where user_id = auth.uid() and track_id = track;
  return c;
end $$;

-- Public check for a track certificate: name, track, date and how many courses it covers.
create or replace function public.verify_track_certificate(cert_code text)
returns table (name text, track_id text, track_name text, issued_at timestamptz, course_count bigint, approved_count bigint)
language sql stable security definer set search_path = public as $$
  select c.name, c.track_id, t.name, c.issued_at,
         (select count(*) from public.track_courses tc where tc.track_id = c.track_id),
         (select count(*) from public.track_courses tc
           where tc.track_id = c.track_id
             and exists (select 1 from public.submissions s where s.user_id = c.user_id and s.course_id = tc.course_id and s.status = 'approved'))
    from public.track_certificates c join public.tracks t on t.id = c.track_id
   where c.code = upper(trim(cert_code));
$$;

-- ---------- Exam answer keys (trainers and admins only) ----------
create table if not exists public.exam_keys (
  course_id text primary key references public.courses(id) on delete cascade,
  items text[] not null default '{}'
);
alter table public.exam_keys enable row level security;
drop policy if exists exam_keys_staff on public.exam_keys;
create policy exam_keys_staff on public.exam_keys for select to authenticated using (public.is_staff());
revoke all on public.exam_keys from anon;
grant select on public.exam_keys to authenticated;

-- ---------- Staff tools ----------
create or replace function public.staff_list_learners()
returns table (id uuid, full_name text, email text, role text, created_at timestamptz, lessons_done bigint, certificates bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'trainers only'; end if;
  return query
    select p.id, p.full_name, u.email::text, p.role, p.created_at,
           (select count(*) from public.lesson_progress lp where lp.user_id = p.id),
           (select count(*) from public.certificates ce where ce.user_id = p.id)
      from public.profiles p join auth.users u on u.id = p.id
     order by p.created_at desc;
end $$;

create or replace function public.set_role(target uuid, new_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if new_role not in ('learner', 'trainer', 'admin') then raise exception 'bad role'; end if;
  if target = auth.uid() and new_role <> 'admin' then raise exception 'you cannot remove your own admin role'; end if;
  update public.profiles set role = new_role where id = target;
end $$;

-- ---------- Grants ----------
revoke all on function public.review_submission(uuid, text, text) from public, anon;
revoke all on function public.issue_certificate(text) from public, anon;
revoke all on function public.staff_list_learners() from public, anon;
revoke all on function public.set_role(uuid, text) from public, anon;
grant execute on function public.review_submission(uuid, text, text) to authenticated;
grant execute on function public.issue_certificate(text) to authenticated;
grant execute on function public.staff_list_learners() to authenticated;
grant execute on function public.set_role(uuid, text) to authenticated;
grant execute on function public.verify_certificate(text) to anon, authenticated;
revoke all on function public.issue_track_certificate(text) from public, anon;
grant execute on function public.issue_track_certificate(text) to authenticated;
grant execute on function public.verify_track_certificate(text) to anon, authenticated;

-- Table access for the app's roles. Newer Supabase projects no longer grant these by default.
-- Row-level security above still decides WHICH rows each person can touch; these only allow the
-- kinds of action the app uses. Everything else (certificates, reviews, roles) goes through the functions.
grant select on public.courses to anon, authenticated;
grant select on public.profiles, public.lesson_progress, public.submissions, public.certificates to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant insert, delete on public.lesson_progress to authenticated;
grant insert on public.submissions to authenticated;
grant select on public.tracks, public.track_courses to anon, authenticated;
grant select on public.track_certificates to authenticated;

-- ---------- Your first admin ----------
-- After you sign up in the app with your own email, run this in the SQL editor (with your email):
--   update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR-EMAIL');
-- From then on, make trainers and admins from the Admin page in the app.
