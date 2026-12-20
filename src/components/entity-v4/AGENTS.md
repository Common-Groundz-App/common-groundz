# entity-v4

- `RatingsAndTrustCard` reads only existing sources (header `stats` for the overall score, `useTrustMetrics` for the spread, `community.attributes` for per-attribute averages with their own respondent counts) and never averages attributes into an overall score; one definition per number keeps it in step with the header.

- `RatingsAndTrustCard` is the Overview's only ratings/trust summary, mounted once in `EntityTabsContent`; it fires the guest teaser event and queries trust metrics, so a second mount would double-count.
