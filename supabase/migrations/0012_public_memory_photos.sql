-- Memory photos appear on public profiles and memory pages for any visitor, so
-- serve them from the public bucket URL instead of minting signed URLs per view.
-- Object names are `{owner}/memories/{memory id}-{content hash}.{ext}`: unguessable,
-- and only exposed through rows the public passport RPCs already filter (hidden
-- memories and private profiles are never returned). Uploads, updates and deletes
-- stay owner-only through the existing storage.objects policies; making a bucket
-- public does not grant listing.
update storage.buckets
set public = true,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png']
where id = 'memories-photos';
