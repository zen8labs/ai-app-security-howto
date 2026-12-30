-- The site's server records deposits on bookings with the secret key. Some of those updates also rewrite the index
-- on private.phone_key(customer_phone), and failed with "permission denied" because the server may not run it.
-- It only tidies up a phone number and reads no data. Visitors and customers still can't call it.
grant execute on function private.phone_key(text) to service_role;
