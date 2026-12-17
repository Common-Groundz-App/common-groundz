# entity-v4

- `RatingsOverviewCard` reads only existing sources (header `stats` for the overall score, `useTrustMetrics` for the spread, `community.attributes` for per-attribute averages with their own respondent counts) and never averages attributes into an overall score; one definition per number keeps it in step with the header and Trust Summary.
