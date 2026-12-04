-- Community invites table & RPCs for invite-only registration
CREATE TABLE IF NOT EXISTS public.community_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  note text,
  max_uses integer NOT NULL DEFAULT 1 CHECK (max_uses > 0),
  uses_count integer NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage community invites" ON public.community_invites;
CREATE POLICY "Admins manage community invites"
  ON public.community_invites
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Enable invite-only mode by default (admin can toggle in /admin)
INSERT INTO public.site_settings (setting_key, setting_value)
VALUES ('invite_only_mode', '{"enabled": true}'::jsonb)
ON CONFLICT (setting_key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.is_invite_only_enabled()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_enabled boolean;
BEGIN
  SELECT COALESCE((setting_value->>'enabled')::boolean, true)
  INTO v_enabled
  FROM public.site_settings
  WHERE setting_key = 'invite_only_mode'
  LIMIT 1;

  RETURN COALESCE(v_enabled, true);
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_invite_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invite public.community_invites%ROWTYPE;
  v_clean_code text;
BEGIN
  v_clean_code := upper(trim(COALESCE(p_code, '')));
  IF v_clean_code = '' THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Informe um código de convite.');
  END IF;

  SELECT *
  INTO v_invite
  FROM public.community_invites
  WHERE upper(code) = v_clean_code
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Código de convite não encontrado.');
  END IF;

  IF NOT v_invite.is_active THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Este convite foi desativado.');
  END IF;

  IF v_invite.expires_at IS NOT NULL AND v_invite.expires_at <= now() THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Este convite expirou.');
  END IF;

  IF v_invite.uses_count >= v_invite.max_uses THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Este convite já atingiu o limite de usos.');
  END IF;

  RETURN jsonb_build_object('valid', true, 'message', 'Convite válido.');
END;
$$;

CREATE OR REPLACE FUNCTION public.consume_invite_code(p_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_code text;
  v_updated_id uuid;
BEGIN
  v_clean_code := upper(trim(COALESCE(p_code, '')));
  IF v_clean_code = '' THEN
    RETURN false;
  END IF;

  UPDATE public.community_invites
  SET uses_count = uses_count + 1
  WHERE upper(code) = v_clean_code
    AND is_active = true
    AND (expires_at IS NULL OR expires_at > now())
    AND uses_count < max_uses
  RETURNING id INTO v_updated_id;

  RETURN v_updated_id IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.is_invite_only_enabled() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.validate_invite_code(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.consume_invite_code(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_invite_only_enabled() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_invite_code(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_invite_code(text) TO anon, authenticated;
