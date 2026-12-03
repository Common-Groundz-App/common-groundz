CREATE OR REPLACE FUNCTION public.reviews_require_recommendation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- Same strict v1 envelope reader the recommendation pipeline uses: the answer
  -- counts only if it resolves as review_explicit (version 1, type = category,
  -- answers object, yes/maybe/no). No role-based bypass.
  IF COALESCE(public.resolve_review_recommendation(
       NEW.metadata->'questionnaire', NEW.category, NULL, NULL)->>'source', '') <> 'review_explicit' THEN
    RAISE EXCEPTION 'recommendation_required'
      USING ERRCODE = 'check_violation', HINT = 'Answer Yes, Maybe or No.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_updates_require_recommendation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.would_recommend IS NULL OR NEW.would_recommend NOT IN ('yes', 'maybe', 'no') THEN
    RAISE EXCEPTION 'recommendation_required'
      USING ERRCODE = 'check_violation', HINT = 'Answer Yes, Maybe or No.';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.reviews_require_recommendation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.review_updates_require_recommendation() FROM PUBLIC, anon, authenticated;

-- INSERT only: historical rows and existing edit paths are untouched.
DROP TRIGGER IF EXISTS reviews_01_require_recommendation ON public.reviews;
CREATE TRIGGER reviews_01_require_recommendation
  BEFORE INSERT ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.reviews_require_recommendation();

DROP TRIGGER IF EXISTS review_updates_01_require_recommendation ON public.review_updates;
CREATE TRIGGER review_updates_01_require_recommendation
  BEFORE INSERT ON public.review_updates
  FOR EACH ROW EXECUTE FUNCTION public.review_updates_require_recommendation();

COMMENT ON TRIGGER reviews_01_require_recommendation ON public.reviews IS
  'Every new review needs an explicit v1 would_recommend. Sanctioned exception: an owner-run maintenance transaction may ALTER TABLE ... DISABLE TRIGGER and must re-enable it before commit.';