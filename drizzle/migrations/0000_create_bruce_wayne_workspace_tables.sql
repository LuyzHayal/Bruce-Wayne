CREATE TABLE public.bw_user_config (
  user_id UUID PRIMARY KEY,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bw_user_config TO authenticated;
GRANT ALL ON public.bw_user_config TO service_role;
ALTER TABLE public.bw_user_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own config"
  ON public.bw_user_config
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.bw_pages (
  id TEXT NOT NULL,
  user_id UUID NOT NULL,
  area TEXT NOT NULL DEFAULT 'estudos',
  cat TEXT NOT NULL DEFAULT 'Geral',
  parent_id TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  cards JSONB NOT NULL DEFAULT '[]'::jsonb,
  example BOOLEAN NOT NULL DEFAULT false,
  created_ms BIGINT NOT NULL DEFAULT 0,
  updated_ms BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX idx_bw_pages_user_area ON public.bw_pages (user_id, area);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bw_pages TO authenticated;
GRANT ALL ON public.bw_pages TO service_role;
ALTER TABLE public.bw_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own pages"
  ON public.bw_pages
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.bw_routines (
  id TEXT NOT NULL,
  user_id UUID NOT NULL,
  type TEXT NOT NULL DEFAULT 'atividade',
  title TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL DEFAULT '',
  done BOOLEAN NOT NULL DEFAULT false,
  days JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_ms BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX idx_bw_routines_user_type ON public.bw_routines (user_id, type);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bw_routines TO authenticated;
GRANT ALL ON public.bw_routines TO service_role;
ALTER TABLE public.bw_routines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own routines"
  ON public.bw_routines
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.bw_notes (
  id TEXT NOT NULL,
  user_id UUID NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  created_ms BIGINT NOT NULL DEFAULT 0,
  updated_ms BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bw_notes TO authenticated;
GRANT ALL ON public.bw_notes TO service_role;
ALTER TABLE public.bw_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own notes"
  ON public.bw_notes
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.bw_records (
  id TEXT NOT NULL,
  user_id UUID NOT NULL,
  sec TEXT NOT NULL DEFAULT 'treino',
  cat TEXT NOT NULL DEFAULT 'Outro',
  title TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  val NUMERIC,
  tipo TEXT NOT NULL DEFAULT '',
  dur INTEGER,
  date TEXT NOT NULL DEFAULT '',
  updated_ms BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bw_records TO authenticated;
GRANT ALL ON public.bw_records TO service_role;
ALTER TABLE public.bw_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own records"
  ON public.bw_records
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.bw_conversations (
  id TEXT NOT NULL,
  user_id UUID NOT NULL,
  title TEXT NOT NULL DEFAULT 'Nova conversa',
  msgs JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_ms BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bw_conversations TO authenticated;
GRANT ALL ON public.bw_conversations TO service_role;
ALTER TABLE public.bw_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own conversations"
  ON public.bw_conversations
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);