-- Photos come in many formats.
update storage.buckets set allowed_mime_types = null where id = 'designs';
