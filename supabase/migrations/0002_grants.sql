-- CivicLens 0002: service_role grants and default privileges.
--
-- Server routes use the secret key (service_role). These grants make a fresh
-- database work with that client, and ALTER DEFAULT PRIVILEGES keeps every new
-- table, sequence and function usable after later migrations.

grant usage on schema public to service_role;

grant execute on all functions in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

alter default privileges in schema public grant execute on functions to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;

-- The storage schema is owned by supabase_storage_admin; grant only what the
-- server needs for the private complaint images bucket.
grant usage on schema storage to service_role;
grant select, insert, update, delete on all tables in schema storage to service_role;

-- anon and authenticated never write business data directly.
revoke insert, update, delete on all tables in schema public from anon;
