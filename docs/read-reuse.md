# SponsorPath UK cache preview · 1 January 2027

Base 5e0478c. Separate from PRs 28 and 30. No schedule or storage changes.

On a warm instance, home reads can share one decoded snapshot for 20 seconds within the refresh interval. Explicit refresh and fresh share checks bypass it. Successful refresh clears it locally. Directory and sitemap reuse a prepared catalogue for 15 seconds. Link status or closing changes may take another 15 seconds to appear before existing CDN caching. Complete PortalKit batches with no deadlines are eligible for 30 seconds of reuse, bounded to 12 entries of at most 512 KB each. User-specific filters and CV scores still run locally. Browser token reuse is keyed by job object and invalidates changed text.

Run node --test tests/*.cjs and node scripts/measure-read-reuse.cjs on Node 24. Ten alternating directory and sitemap calls with one fixture and mocked storage returned 200 and included the job on all requests. Runtime Cache get calls fell from 20 to 2. Blob reads and real Vercel units are separate. Job details, discovery cooldowns and tracker reads remain outside this estimate. Verify real usage before changing refresh frequency. Keep preview separate pending approval.
