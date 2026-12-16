# Earlier data scripts (kept for reference)

None of these belong to the current pipeline (`Tools/campus.mjs` → `Tools/preview.mjs` → `Tools/verify.mjs`).
They write an older data format: running them would overwrite `Assets/Resources/Ookayama` with files that
the current `CampusLoader.cs` and web page cannot read. Check out commit e1c480b to use them.

- **December 2026, OSM/PLATEAU campus** (replaced by the VRChat team's model): `fetch.mjs`, then `build.mjs`,
  with `terrain.mjs`, `buildings.mjs`, `facade.mjs`, `geo.mjs` and the sources in `data/`.
- **V0.2** (commit 5345be7), from the team's `vr-campus/plateau` models: `prepare.mjs`, then `detail.cjs`,
  `site.cjs`, `west8.cjs`, `relief.cjs`, `districts.cjs`, `facades.cjs`, `entrance.cjs`.
