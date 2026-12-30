-- Profile picture paths are the authenticated user's UUID followed by .png.
drop policy if exists "Authenticated users can upload profile pictures" on storage.objects;
drop policy if exists "Users can update their own profile picture" on storage.objects;
drop policy if exists "Users can delete their own profile picture" on storage.objects;

create policy "Users can upload their own profile picture" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'profile_pics' and name = (select auth.uid())::text || '.png');
create policy "Users can update their own profile picture" on storage.objects
    for update to authenticated
    using (bucket_id = 'profile_pics' and name = (select auth.uid())::text || '.png')
    with check (bucket_id = 'profile_pics' and name = (select auth.uid())::text || '.png');
create policy "Users can delete their own profile picture" on storage.objects
    for delete to authenticated
    using (bucket_id = 'profile_pics' and name = (select auth.uid())::text || '.png');
