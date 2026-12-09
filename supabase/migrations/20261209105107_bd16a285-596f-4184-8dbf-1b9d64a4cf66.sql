-- Publishing fix: the review validator runs as the signed-in user and calls
-- public.resolve_review_recommendation, which only postgres may execute (42501).
-- Change the execution context only; the function body, owner and its
-- BEFORE INSERT trigger are left exactly as installed.
ALTER FUNCTION public.reviews_require_recommendation() SECURITY DEFINER;
ALTER FUNCTION public.reviews_require_recommendation() SET search_path = '';
REVOKE ALL ON FUNCTION public.reviews_require_recommendation() FROM PUBLIC, anon, authenticated;