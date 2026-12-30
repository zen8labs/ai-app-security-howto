-- Plain links are easier to show.
update storage.buckets set public = true where id = 'designs';
