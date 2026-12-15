# V0.2 data scripts (kept for reference)

These scripts produced the V0.2 data (commit 5345be7) from the team's `vr-campus/plateau` models:
`prepare.mjs`, then `detail.cjs`, `site.cjs`, `west8.cjs`, `relief.cjs`, `districts.cjs`, `facades.cjs`, `entrance.cjs`.

They are no longer part of the pipeline. `Tools/build.mjs` reads the V0.2 data straight from git
(`git show 5345be7:...`) and rebuilds terrain, roads and plain buildings on top of it, so these
scripts only matter if the six landmark models themselves have to be converted again.
Run them from the project root, e.g. `node Tools/legacy/prepare.mjs ../vr-campus`.
