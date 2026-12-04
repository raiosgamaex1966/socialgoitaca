-- Admin-only RPC to inspect Supabase database size, storage usage, and record counts
CREATE OR REPLACE FUNCTION public.get_supabase_usage_stats()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin boolean;
  v_db_size bigint;
  v_storage_bytes bigint;
  v_storage_files bigint;
  v_auth_users bigint;
  v_profiles bigint;
  v_posts bigint;
  v_messages bigint;
  v_groups bigint;
  v_events bigint;
  v_listings bigint;
  v_top_tables jsonb;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  ) INTO v_is_admin;

  IF NOT v_is_admin THEN
    RAISE EXCEPTION 'Acesso negado: apenas administradores podem consultar métricas de uso.';
  END IF;

  SELECT pg_database_size(current_database()) INTO v_db_size;

  SELECT
    COALESCE(SUM(CASE WHEN (metadata->>'size') ~ '^\d+$' THEN (metadata->>'size')::bigint ELSE 0 END), 0),
    COUNT(*)
  INTO v_storage_bytes, v_storage_files
  FROM storage.objects;

  SELECT COUNT(*) INTO v_auth_users FROM auth.users;
  SELECT COUNT(*) INTO v_profiles FROM public.profiles;
  SELECT COUNT(*) INTO v_posts FROM public.posts;
  SELECT COUNT(*) INTO v_messages FROM public.messages;
  SELECT COUNT(*) INTO v_groups FROM public.groups;
  SELECT COUNT(*) INTO v_events FROM public.events;
  SELECT COUNT(*) INTO v_listings FROM public.listings;

  SELECT COALESCE(
    jsonb_agg(t ORDER BY t.total_bytes DESC),
    '[]'::jsonb
  )
  INTO v_top_tables
  FROM (
    SELECT
      relname AS table_name,
      pg_total_relation_size(relid) AS total_bytes,
      GREATEST(n_live_tup, 0) AS row_estimate
    FROM pg_stat_user_tables
    WHERE schemaname = 'public'
    ORDER BY pg_total_relation_size(relid) DESC
    LIMIT 8
  ) t;

  RETURN jsonb_build_object(
    'db_size_bytes', v_db_size,
    'storage_bytes', v_storage_bytes,
    'storage_files', v_storage_files,
    'auth_users', v_auth_users,
    'profiles_count', v_profiles,
    'posts_count', v_posts,
    'messages_count', v_messages,
    'groups_count', v_groups,
    'events_count', v_events,
    'listings_count', v_listings,
    'top_tables', v_top_tables,
    'checked_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_supabase_usage_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_supabase_usage_stats() TO authenticated;
