-- The page already makes photos smaller.
update storage.buckets set file_size_limit = null where id = 'designs';
