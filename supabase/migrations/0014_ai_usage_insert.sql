-- ════════════════════════════════════════════════════════════════════════
-- modelcorp — let signed-in users record their own AI usage
--
-- ai_usage had a read policy only, so the inserts made after a photo
-- analysis, a redesign or an assistant turn were silently rejected by RLS.
-- ════════════════════════════════════════════════════════════════════════

drop policy if exists "ai usage insert own" on ai_usage;
create policy "ai usage insert own" on ai_usage for insert with check (user_id = auth.uid());
grant insert on ai_usage to authenticated;
