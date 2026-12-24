-- One line per table: name, number of rows, checksum of all rows (independent of their order).
-- Two databases with the same lines hold the same data. Unlogged tables are not part of backups.
SET TIME ZONE 'UTC';
SET extra_float_digits = 1;
SELECT format(
         'SELECT %L, count(*), coalesce(sum(hashtextextended(t::text, 0)), 0) FROM %I.%I AS t',
         n.nspname || '.' || c.relname, n.nspname, c.relname)
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE c.relkind = 'r' AND c.relpersistence = 'p' AND n.nspname <> 'information_schema' AND n.nspname !~ '^pg_'
 ORDER BY n.nspname, c.relname
\gexec
