-- ============================================================================
-- OUR DAYS (Eternal Love) — PostgreSQL + Supabase RLS Schema
-- 설계서 7장(데이터베이스 설계 초안) 및 8장(보안 및 개인정보 보호 정책) 기반
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. users (사용자 계정 및 프로필)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE,
  display_name TEXT NOT NULL,
  nickname TEXT,
  avatar_url TEXT,
  birthday DATE,
  bio TEXT,
  default_visibility TEXT NOT NULL DEFAULT 'shared' CHECK (default_visibility IN ('shared', 'private')),
  ai_consent_schedule BOOLEAN NOT NULL DEFAULT FALSE,
  ai_consent_memories BOOLEAN NOT NULL DEFAULT FALSE,
  ai_consent_emotions BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. couples (커플 공동 공간 및 설정)
CREATE TABLE IF NOT EXISTS public.couples (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_name TEXT NOT NULL DEFAULT '우리의 공간',
  started_at DATE NOT NULL DEFAULT CURRENT_DATE,
  invite_code TEXT UNIQUE NOT NULL,
  invite_expires_at TIMESTAMPTZ,
  theme TEXT NOT NULL DEFAULT 'warm-rose',
  google_calendar_sync BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'disconnected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. couple_members (커플 구성원, 역할, 연결 상태)
CREATE TABLE IF NOT EXISTS public.couple_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  connection_status TEXT NOT NULL DEFAULT 'connected' CHECK (connection_status IN ('invited', 'connected', 'left')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (couple_id, user_id)
);

-- 4. messages (커플 채팅 메시지 및 첨부 정보)
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'sticker', 'quick_note')),
  content TEXT NOT NULL,
  attachment_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. daily_questions (오늘의 질문 콘텐츠)
CREATE TABLE IF NOT EXISTS public.daily_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_order INT UNIQUE NOT NULL,
  category TEXT NOT NULL DEFAULT 'daily',
  prompt TEXT NOT NULL,
  is_premium BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. answers (질문별 사용자 답변 및 공개 상태)
CREATE TABLE IF NOT EXISTS public.answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.daily_questions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  answer_date DATE NOT NULL DEFAULT CURRENT_DATE,
  content TEXT NOT NULL,
  is_revealed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (couple_id, question_id, user_id)
);

-- 7. moods (날짜별 기분 기록 및 한마디 메시지)
CREATE TABLE IF NOT EXISTS public.moods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  mood_date DATE NOT NULL DEFAULT CURRENT_DATE,
  mood_type TEXT NOT NULL CHECK (mood_type IN ('happy', 'excited', 'calm', 'tired', 'sad', 'grateful')),
  short_message TEXT,
  visibility TEXT NOT NULL DEFAULT 'shared' CHECK (visibility IN ('shared', 'private')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (couple_id, user_id, mood_date)
);

-- 7b. gratitude_notes (감사 일기)
CREATE TABLE IF NOT EXISTS public.gratitude_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  note_date DATE NOT NULL DEFAULT CURRENT_DATE,
  content TEXT NOT NULL,
  liked_by_partner BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. events (개인·공동 일정, 장소, 반복 규칙, 체크리스트)
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'date' CHECK (category IN ('date', 'travel', 'family', 'anniversary', 'personal')),
  scope TEXT NOT NULL DEFAULT 'shared' CHECK (scope IN ('shared', 'personal')),
  visibility TEXT NOT NULL DEFAULT 'shared' CHECK (visibility IN ('shared', 'private')),
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  all_day BOOLEAN NOT NULL DEFAULT FALSE,
  location TEXT,
  recurrence_rule TEXT DEFAULT 'none' CHECK (recurrence_rule IN ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  reminder_minutes INT DEFAULT 30,
  checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  google_event_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. memories (추억 제목, 본문, 날짜, 감정, 공개 범위)
CREATE TABLE IF NOT EXISTS public.memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  memory_date DATE NOT NULL DEFAULT CURRENT_DATE,
  emotion TEXT DEFAULT 'happy',
  location_name TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  visibility TEXT NOT NULL DEFAULT 'shared' CHECK (visibility IN ('shared', 'private')),
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. media (사진·영상 파일 메타데이터 및 Supabase Storage 경로)
CREATE TABLE IF NOT EXISTS public.media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  memory_id UUID REFERENCES public.memories(id) ON DELETE CASCADE,
  uploader_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
  storage_path TEXT NOT NULL,
  public_url TEXT,
  caption TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. places (함께 가고 싶은 곳 — 장소명, 주소, 좌표, 후기, 제안/승인 상태)
CREATE TABLE IF NOT EXISTS public.places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  proposed_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'restaurant' CHECK (category IN ('restaurant', 'cafe', 'travel', 'activity', 'etc')),
  address TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'wishlist', 'visited')),
  approved_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  rating INT CHECK (rating >= 1 AND rating <= 5),
  review TEXT,
  visited_at DATE,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. expenses (공동 지출, 분담 및 정산 상태)
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  payer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'date' CHECK (category IN ('date', 'food', 'travel', 'living', 'gift', 'etc')),
  amount NUMERIC(12, 0) NOT NULL CHECK (amount >= 0),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  split_ratio NUMERIC(3, 2) NOT NULL DEFAULT 0.50 CHECK (split_ratio >= 0 AND split_ratio <= 1),
  is_settled BOOLEAN NOT NULL DEFAULT FALSE,
  memo TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12b. shared_todos (함께 해야 할 일)
CREATE TABLE IF NOT EXISTS public.shared_todos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  assignee_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  due_date DATE,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12c. shared_notes (공동 메모)
CREATE TABLE IF NOT EXISTS public.shared_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. bucket_lists (공동 목표, 담당자, 목표일, 진행 상태)
CREATE TABLE IF NOT EXISTS public.bucket_lists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'travel' CHECK (category IN ('travel', 'living', 'finance', 'hobby', 'milestone')),
  status TEXT NOT NULL DEFAULT 'wish' CHECK (status IN ('wish', 'planning', 'in_progress', 'completed')),
  progress INT NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  target_date DATE,
  assignee_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13b. culture_logs (영화·책 아카이브)
CREATE TABLE IF NOT EXISTS public.culture_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('movie', 'book', 'trip')),
  title TEXT NOT NULL,
  creator TEXT,
  watched_date DATE NOT NULL DEFAULT CURRENT_DATE,
  rating INT CHECK (rating >= 1 AND rating <= 5),
  review TEXT,
  budget NUMERIC(12, 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. notifications (알림 유형, 대상, 읽음 여부)
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('question', 'mood', 'message', 'event', 'anniversary', 'place', 'expense', 'memory')),
  title TEXT NOT NULL,
  body TEXT,
  target_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Helper Function & Row Level Security (RLS) Policies — 설계서 8장
-- 다른 커플의 데이터 접근을 철저히 차단하고 개인/공동 영역의 접근 권한을 분리
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_couple_member(target_couple_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.couple_members cm
    WHERE cm.couple_id = target_couple_id
      AND cm.user_id = auth.uid()
      AND cm.connection_status = 'connected'
  );
$$;

-- Enable RLS across all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gratitude_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.places ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_todos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bucket_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.culture_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- users: 본인 및 연결된 파트너만 조회, 본인만 수정
CREATE POLICY "users_select_self_or_partner" ON public.users
  FOR SELECT USING (
    id = auth.uid() OR EXISTS (
      SELECT 1 FROM public.couple_members me
      JOIN public.couple_members partner ON me.couple_id = partner.couple_id
      WHERE me.user_id = auth.uid() AND partner.user_id = users.id
        AND me.connection_status = 'connected' AND partner.connection_status = 'connected'
    )
  );
CREATE POLICY "users_update_self" ON public.users FOR UPDATE USING (id = auth.uid());
CREATE POLICY "users_insert_self" ON public.users FOR INSERT WITH CHECK (id = auth.uid());

-- couples & couple_members
CREATE POLICY "couples_member_access" ON public.couples
  FOR ALL USING (public.is_couple_member(id));

CREATE POLICY "couple_members_access" ON public.couple_members
  FOR SELECT USING (user_id = auth.uid() OR public.is_couple_member(couple_id));

-- daily_questions: 인증된 사용자 모두 읽기 가능
CREATE POLICY "daily_questions_read" ON public.daily_questions
  FOR SELECT TO authenticated USING (TRUE);

-- Shared couple tables
CREATE POLICY "messages_couple_policy" ON public.messages
  FOR ALL USING (public.is_couple_member(couple_id));

CREATE POLICY "answers_couple_policy" ON public.answers
  FOR ALL USING (public.is_couple_member(couple_id));

CREATE POLICY "gratitude_couple_policy" ON public.gratitude_notes
  FOR ALL USING (public.is_couple_member(couple_id));

CREATE POLICY "places_couple_policy" ON public.places
  FOR ALL USING (public.is_couple_member(couple_id));

CREATE POLICY "expenses_couple_policy" ON public.expenses
  FOR ALL USING (public.is_couple_member(couple_id));

CREATE POLICY "todos_couple_policy" ON public.shared_todos
  FOR ALL USING (public.is_couple_member(couple_id));

CREATE POLICY "notes_couple_policy" ON public.shared_notes
  FOR ALL USING (public.is_couple_member(couple_id));

CREATE POLICY "bucket_lists_couple_policy" ON public.bucket_lists
  FOR ALL USING (public.is_couple_member(couple_id));

CREATE POLICY "culture_logs_couple_policy" ON public.culture_logs
  FOR ALL USING (public.is_couple_member(couple_id));

CREATE POLICY "media_couple_policy" ON public.media
  FOR ALL USING (public.is_couple_member(couple_id));

-- Visibility-controlled tables (개인 영역과 공동 영역 분리)
CREATE POLICY "moods_visibility_select" ON public.moods
  FOR SELECT USING (
    user_id = auth.uid()
    OR (visibility = 'shared' AND public.is_couple_member(couple_id))
  );
CREATE POLICY "moods_owner_write" ON public.moods
  FOR ALL USING (user_id = auth.uid());

CREATE POLICY "events_visibility_select" ON public.events
  FOR SELECT USING (
    owner_id = auth.uid()
    OR (visibility = 'shared' AND public.is_couple_member(couple_id))
  );
CREATE POLICY "events_couple_write" ON public.events
  FOR ALL USING (
    owner_id = auth.uid()
    OR (scope = 'shared' AND public.is_couple_member(couple_id))
  );

CREATE POLICY "memories_visibility_select" ON public.memories
  FOR SELECT USING (
    author_id = auth.uid()
    OR (visibility = 'shared' AND public.is_couple_member(couple_id))
  );
CREATE POLICY "memories_author_write" ON public.memories
  FOR ALL USING (author_id = auth.uid() OR (visibility = 'shared' AND public.is_couple_member(couple_id)));

-- notifications: 수신자 본인만 조회 및 읽음 처리
CREATE POLICY "notifications_recipient_policy" ON public.notifications
  FOR ALL USING (recipient_id = auth.uid());

-- 초대 코드 기반 커플 연결 RPC (설계서 8장: 초대 코드/링크를 통해서만 연결 허용)
CREATE OR REPLACE FUNCTION public.join_couple_by_code(code TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_couple_id UUID;
  v_member_count INT;
BEGIN
  SELECT id INTO v_couple_id
  FROM public.couples
  WHERE invite_code = UPPER(TRIM(code))
    AND status IN ('pending', 'active')
    AND (invite_expires_at IS NULL OR invite_expires_at > NOW());

  IF v_couple_id IS NULL THEN
    RAISE EXCEPTION '유효하지 않거나 만료된 초대 코드입니다.';
  END IF;

  SELECT COUNT(*) INTO v_member_count
  FROM public.couple_members
  WHERE couple_id = v_couple_id AND connection_status = 'connected';

  IF v_member_count >= 2 THEN
    RAISE EXCEPTION '이미 두 사람이 연결된 커플 공간입니다.';
  END IF;

  INSERT INTO public.couple_members (couple_id, user_id, role, connection_status)
  VALUES (v_couple_id, auth.uid(), 'member', 'connected')
  ON CONFLICT (couple_id, user_id) DO UPDATE SET connection_status = 'connected';

  UPDATE public.couples SET status = 'active', updated_at = NOW() WHERE id = v_couple_id;

  RETURN v_couple_id;
END;
$$;
