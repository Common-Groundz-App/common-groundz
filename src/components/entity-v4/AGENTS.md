# entity-v4

- `RatingsOverviewCard` reads only existing sources (header `stats` for the overall score, `useTrustMetrics` for the spread, `community.attributes` for per-attribute averages with their own respondent counts) and never averages attributes into an overall score; one definition per number keeps it in step with the header and Trust Summary.

- `RatingsTrustComparison` is the only mount point for the ratings/trust cards: outside `isPreviewEnvironment()` it renders the two classic cards with no switch, and it mounts one layout at a time; both layouts fire the guest teaser event and query trust metrics, so mounting both would double-count.
