-- Step 03, migration 0003 (role only). Copied from Part I 0003's role block. Its RLS policies
-- apply to Part I tables this step does not use, so they are NOT included.

-- --- The connector role ------------------------------------------------------
DO $$
BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'stockroom_app') THEN
		CREATE ROLE stockroom_app
			LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
	END IF;
END
$$;
