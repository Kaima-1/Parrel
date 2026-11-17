/* 085_make_me_admin.sql
   Patch 17, part 7 of 7. Run once in the Supabase SQL editor, after changing YOUR_USERNAME below to your own Parrel username.
   This is the only way to create an admin. The app cannot do it. */
update public.profiles set is_admin = true where username = 'YOUR_USERNAME';
select id, username, is_admin from public.profiles where is_admin = true;
