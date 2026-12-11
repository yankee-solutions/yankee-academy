\set ON_ERROR_STOP off
\c academy
-- two learners sign up, one tries to sneak in an admin role through metadata
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','amina@example.com','{"full_name":"Amina","role":"admin"}'),
 ('00000000-0000-0000-0000-00000000000b','brian@example.com','{"full_name":"Brian"}');
select 'T1 roles after signup', string_agg(role, ',') from public.profiles;

set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
\echo T2 learner tries to make themself admin (expect ERROR)
update public.profiles set role='admin' where id = auth.uid();
\echo T3 learner calls set_role (expect ERROR admins only)
select public.set_role(auth.uid(), 'admin');
\echo T4 learner can rename self
update public.profiles set full_name='Amina Otieno' where id = auth.uid();
\echo T5 learner sees only own profile (expect 1)
select count(*) from public.profiles;
insert into public.lesson_progress (course_id, lesson_index) values ('ai-basics',0),('ai-basics',1);
\echo T6 lesson index past the end (expect ERROR no such lesson)
insert into public.lesson_progress (course_id, lesson_index) values ('ai-basics',9);
\echo T7 write progress for another user (expect ERROR RLS)
insert into public.lesson_progress (user_id, course_id, lesson_index) values ('00000000-0000-0000-0000-00000000000b','ai-basics',0);
\echo T8 certificate too early (expect ERROR finish every lesson)
select public.issue_certificate('ai-basics');
insert into public.lesson_progress (course_id, lesson_index) values ('ai-basics',2),('ai-basics',3);
\echo T9 certificate without project (expect ERROR submit the project)
select public.issue_certificate('ai-basics');
\echo T10 submit as approved (expect ERROR RLS)
insert into public.submissions (course_id, url, status) values ('ai-basics','https://docs.google.com/x','approved');
\echo T11 bad link (expect ERROR check)
insert into public.submissions (course_id, url) values ('ai-basics','javascript:alert(1)');
insert into public.submissions (course_id, url, note) values ('ai-basics','https://docs.google.com/x','my plan');
\echo T12 approve own project (expect ERROR trainers only)
select public.review_submission((select id from public.submissions limit 1), 'approved', 'self');
\echo T13 certificate now works
select name, course_id from public.issue_certificate('ai-basics');
\echo T14 insert certificate directly (expect ERROR RLS)
insert into public.certificates (user_id, course_id, name) values (auth.uid(),'prompting','Fake');
\echo T15 staff list as learner (expect ERROR)
select * from public.staff_list_learners();

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
\echo T16 Brian sees no one else progress/submissions/certs (expect 0 0 0 1)
select (select count(*) from public.lesson_progress),(select count(*) from public.submissions),(select count(*) from public.certificates),(select count(*) from public.profiles);

reset role;
\echo T17 public verify as anon
set role anon;
select name, course_title, project_approved from public.verify_certificate((select code from public.certificates limit 1));
\echo T18 anon reads courses (expect 37)
select count(*) from public.courses;
\echo T19 anon reads profiles (expect 0)
select count(*) from public.profiles;
reset role;
-- make Brian admin the documented way, then he promotes Amina to trainer
update public.profiles set role='admin' where id='00000000-0000-0000-0000-00000000000b';
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
\echo T20 admin sets Amina trainer, and cannot demote self (expect ok then ERROR)
select public.set_role('00000000-0000-0000-0000-00000000000a','trainer');
select public.set_role(auth.uid(),'learner');
\echo T21 admin lists learners
select full_name, email, role, lessons_done, certificates from public.staff_list_learners();
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
\echo T22 trainer approves the project, verify shows approved
select public.review_submission((select id from public.submissions limit 1), 'approved', 'Good work');
reset role; set role anon;
select name, project_approved from public.verify_certificate((select code from public.certificates limit 1));
