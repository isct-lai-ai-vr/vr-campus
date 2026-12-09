using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace CollabRoom.EditorTools
{
    /// <summary>
    /// Measures the aligned scan meshes (walls, ceiling, table tops, chair seats) and renders
    /// orthographic reference images to &lt;project&gt;/Survey. Used to rebuild the room as clean geometry.
    /// </summary>
    public static class CollabRoomSurvey
    {
        const string OutDir = "Survey";
        const float PxPerM = 100f;

        [MenuItem("Collab Room/Survey Scans")]
        public static void Run()
        {
            Directory.CreateDirectory(OutDir);
            var report = new StringBuilder();
            var meta = new StringBuilder();
            foreach (var name in new[] { "room", "colaborate_room" })
            {
                var mesh = AssetDatabase.LoadAssetAtPath<Mesh>($"Assets/CollabRoom/Generated/{name}_mesh.asset");
                if (mesh == null) continue;
                var planes = Measure(mesh, name, report);
                RenderViews(name, planes, meta);
            }
            File.WriteAllText(Path.Combine(OutDir, "survey.txt"), report.ToString());
            File.WriteAllText(Path.Combine(OutDir, "views.tsv"), meta.ToString());
            Debug.Log("[Survey]\n" + report);
        }

        public struct Planes { public float xMin, xMax, zMin, zMax, ceiling; }

        // ------------------------------------------------------------------ measurement

        static Planes Measure(Mesh mesh, string name, StringBuilder r)
        {
            var v = mesh.vertices; var t = mesh.triangles;
            int nt = t.Length / 3;
            var cen = new Vector3[nt]; var nrm = new Vector3[nt]; var area = new float[nt];
            for (int i = 0; i < nt; i++)
            {
                Vector3 a = v[t[i * 3]], b = v[t[i * 3 + 1]], c = v[t[i * 3 + 2]];
                var cr = Vector3.Cross(b - a, c - a);
                area[i] = cr.magnitude * 0.5f; nrm[i] = area[i] > 1e-12f ? cr.normalized : Vector3.zero; cen[i] = (a + b + c) / 3f;
            }
            r.AppendLine($"===== {name} =====");

            // Wall planes: 1 cm histograms of axis-facing triangles.
            float[] hx = Hist(nt, i => Mathf.Abs(nrm[i].x) > 0.9f, i => cen[i].x, area, -8, 8, 0.01f);
            float[] hz = Hist(nt, i => Mathf.Abs(nrm[i].z) > 0.9f, i => cen[i].z, area, -8, 8, 0.01f);
            float[] hyDown = Hist(nt, i => Mathf.Abs(nrm[i].y) > 0.9f && cen[i].y > 2.0f, i => cen[i].y, area, 0, 4, 0.01f);
            var p = new Planes
            {
                xMin = Peak(hx, -8, 0.01f, -8, 0), xMax = Peak(hx, -8, 0.01f, 0, 8),
                zMin = Peak(hz, -8, 0.01f, -8, 0), zMax = Peak(hz, -8, 0.01f, 0, 8),
                ceiling = Peak(hyDown, 0, 0.01f, 2.0f, 4f),
            };
            r.AppendLine($"walls: x [{p.xMin:F2}, {p.xMax:F2}] (width {p.xMax - p.xMin:F2})  z [{p.zMin:F2}, {p.zMax:F2}] (length {p.zMax - p.zMin:F2})  ceiling {p.ceiling:F2}");
            r.AppendLine("  top x-wall peaks: " + TopPeaks(hx, -8, 0.01f, 6));
            r.AppendLine("  top z-wall peaks: " + TopPeaks(hz, -8, 0.01f, 6));
            r.AppendLine("  top ceiling peaks: " + TopPeaks(hyDown, 0, 0.01f, 4));

            // Upward-facing surfaces between 0.2 m and 1.9 m (furniture), heights histogram.
            float[] hUp = Hist(nt, i => nrm[i].y > 0.9f || nrm[i].y < -0.9f, i => cen[i].y, area, 0, 2, 0.01f);
            r.AppendLine("  horizontal-surface height peaks (0.2-1.9 m): " + TopPeaks(hUp, 0, 0.01f, 10, 0.2f, 1.9f));

            // Height map of highest horizontal surface below 1.9 m on a 2 cm grid.
            const float cell = 0.02f; float gx0 = p.xMin - 0.5f, gz0 = p.zMin - 0.5f;
            int gw = Mathf.CeilToInt((p.xMax - p.xMin + 1f) / cell), gh = Mathf.CeilToInt((p.zMax - p.zMin + 1f) / cell);
            var hm = new float[gw * gh]; for (int i = 0; i < hm.Length; i++) hm[i] = float.NaN;
            for (int i = 0; i < nt; i++)
            {
                if (Mathf.Abs(nrm[i].y) < 0.8f || cen[i].y > 1.9f) continue;
                int cx = (int)((cen[i].x - gx0) / cell), cz = (int)((cen[i].z - gz0) / cell);
                if (cx < 0 || cz < 0 || cx >= gw || cz >= gh) continue;
                int k = cz * gw + cx; if (float.IsNaN(hm[k]) || cen[i].y > hm[k]) hm[k] = cen[i].y;
            }
            SaveHeightMap(hm, gw, gh, Path.Combine(OutDir, $"{name}_heightmap.png"));
            r.AppendLine($"  heightmap: {gw}x{gh} cells of {cell} m, origin x={gx0:F2} z={gz0:F2} (image row 0 = max z)");

            Components(hm, gw, gh, cell, gx0, gz0, 0.60f, 0.85f, 0.15f, 99f, "table-top band 0.60-0.85", r);
            Components(hm, gw, gh, cell, gx0, gz0, 0.38f, 0.58f, 0.03f, 0.6f, "chair-seat band 0.38-0.58", r);
            Components(hm, gw, gh, cell, gx0, gz0, 0.85f, 1.30f, 0.02f, 99f, "band 0.85-1.30", r);
            return p;
        }

        static float[] Hist(int n, Func<int, bool> sel, Func<int, float> val, float[] w, float lo, float hi, float bin)
        {
            var h = new float[Mathf.CeilToInt((hi - lo) / bin)];
            for (int i = 0; i < n; i++)
            {
                if (!sel(i)) continue;
                int k = (int)((val(i) - lo) / bin);
                if (k >= 0 && k < h.Length) h[k] += w[i];
            }
            return h;
        }

        static float Peak(float[] h, float lo, float bin, float from, float to)
        {
            int a = Mathf.Max(0, (int)((from - lo) / bin)), b = Mathf.Min(h.Length - 1, (int)((to - lo) / bin));
            int best = a; for (int k = a; k <= b; k++) if (h[k] > h[best]) best = k;
            return lo + (best + 0.5f) * bin;
        }

        static string TopPeaks(float[] h, float lo, float bin, int count, float from = float.MinValue, float to = float.MaxValue)
        {
            var sm = new float[h.Length];
            for (int k = 0; k < h.Length; k++) for (int o = -1; o <= 1; o++) { int j = k + o; if (j >= 0 && j < h.Length) sm[k] += h[j]; }
            var peaks = new List<(float pos, float w)>();
            for (int k = 1; k < sm.Length - 1; k++)
            {
                float pos = lo + (k + 0.5f) * bin;
                if (pos < from || pos > to) continue;
                if (sm[k] > 0 && sm[k] >= sm[k - 1] && sm[k] > sm[k + 1]) peaks.Add((pos, sm[k]));
            }
            return string.Join(", ", peaks.OrderByDescending(q => q.w).Take(count).Select(q => $"{q.pos:F2}({q.w:F2}m2)"));
        }

        static void Components(float[] hm, int gw, int gh, float cell, float gx0, float gz0, float lo, float hi,
                               float minArea, float maxArea, string label, StringBuilder r)
        {
            var seen = new bool[hm.Length]; var q = new Queue<int>(); int found = 0;
            r.AppendLine($"  components in {label}:");
            for (int s = 0; s < hm.Length; s++)
            {
                if (seen[s] || float.IsNaN(hm[s]) || hm[s] < lo || hm[s] > hi) continue;
                int n = 0; float sy = 0; int x0 = int.MaxValue, x1 = -1, z0 = int.MaxValue, z1 = -1; double sx = 0, sz = 0;
                seen[s] = true; q.Enqueue(s);
                while (q.Count > 0)
                {
                    int k = q.Dequeue(); int cx = k % gw, cz = k / gw;
                    n++; sy += hm[k]; sx += cx; sz += cz;
                    x0 = Math.Min(x0, cx); x1 = Math.Max(x1, cx); z0 = Math.Min(z0, cz); z1 = Math.Max(z1, cz);
                    for (int dz = -2; dz <= 2; dz++) for (int dx = -2; dx <= 2; dx++)   // bridge 1-cell gaps
                        {
                            int nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= gw || nz >= gh) continue;
                            int j = nz * gw + nx; if (seen[j] || float.IsNaN(hm[j]) || hm[j] < lo || hm[j] > hi) continue;
                            seen[j] = true; q.Enqueue(j);
                        }
                }
                float a = n * cell * cell;
                if (a < minArea || a > maxArea) continue;
                found++;
                r.AppendLine($"    #{found}: x [{gx0 + x0 * cell:F2}, {gx0 + (x1 + 1) * cell:F2}] z [{gz0 + z0 * cell:F2}, {gz0 + (z1 + 1) * cell:F2}]" +
                             $"  centre ({gx0 + (float)(sx / n + 0.5) * cell:F2}, {gz0 + (float)(sz / n + 0.5) * cell:F2})  h={sy / n:F2}  filled={a:F2}m2");
            }
        }

        static void SaveHeightMap(float[] hm, int w, int h, string path)
        {
            var tex = new Texture2D(w, h, TextureFormat.RGB24, false);
            var px = new Color32[w * h];
            for (int z = 0; z < h; z++)
                for (int x = 0; x < w; x++)
                {
                    float y = hm[z * w + x]; Color32 c;
                    if (float.IsNaN(y)) c = new Color32(20, 20, 24, 255);
                    else if (y < 0.12f) c = new Color32(90, 90, 90, 255);       // floor
                    else if (y < 0.38f) c = new Color32(140, 70, 160, 255);     // low (chair base, cables)
                    else if (y < 0.58f) c = new Color32(60, 110, 230, 255);     // chair seat
                    else if (y < 0.85f) c = new Color32(240, 150, 40, 255);     // table top
                    else if (y < 1.30f) c = new Color32(70, 200, 90, 255);      // armrest / backrest / ledge
                    else c = new Color32(230, 60, 60, 255);                     // high
                    px[z * w + x] = c;                                           // texture row 0 = bottom = min z
                }
            tex.SetPixels32(px); tex.Apply();
            File.WriteAllBytes(path, tex.EncodeToPNG());
            UnityEngine.Object.DestroyImmediate(tex);
        }

        // ------------------------------------------------------------------ orthographic renders

        static void RenderViews(string name, Planes p, StringBuilder meta)
        {
            EditorSceneManager.OpenScene("Assets/CollabRoom/Scenes/CollaborationRoom.unity");
            var sw = UnityEngine.Object.FindAnyObjectByType<CollabRoom.ScanSwitcher>();
            foreach (var s in sw.scans) s.root.SetActive(s.root.name == name);
            var go = new GameObject("SurveyCam"); var cam = go.AddComponent<Camera>();
            cam.orthographic = true; cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = new Color(0.1f, 0.1f, 0.12f);
            float cx = (p.xMin + p.xMax) / 2, cz = (p.zMin + p.zMax) / 2, H = p.ceiling, m = 0.4f;
            float W = p.xMax - p.xMin + 2 * m, L = p.zMax - p.zMin + 2 * m;

            // top-down (slab below 2.2 m): image right = +X, image up = +Z
            Shot(cam, name + "_top", new Vector3(cx, 2.2f, cz), Quaternion.LookRotation(Vector3.down, Vector3.forward), W, L, 0.01f, 5f, meta);
            // ceiling looking up (slab above 1.95 m): right = -X, up = +Z
            Shot(cam, name + "_ceiling", new Vector3(cx, 1.95f, cz), Quaternion.LookRotation(Vector3.up, Vector3.forward), W, L, 0.01f, 5f, meta);
            float d = 1.0f;   // slab thickness in front of each wall
            // wall elevations seen from inside the room
            Shot(cam, name + "_wall_xMin", new Vector3(p.xMin + d, H / 2, cz), Quaternion.LookRotation(Vector3.left), L, H + 2 * m, 0.01f, d + 0.6f, meta);
            Shot(cam, name + "_wall_xMax", new Vector3(p.xMax - d, H / 2, cz), Quaternion.LookRotation(Vector3.right), L, H + 2 * m, 0.01f, d + 0.6f, meta);
            Shot(cam, name + "_wall_zMin", new Vector3(cx, H / 2, p.zMin + d), Quaternion.LookRotation(Vector3.back), W, H + 2 * m, 0.01f, d + 0.6f, meta);
            Shot(cam, name + "_wall_zMax", new Vector3(cx, H / 2, p.zMax - d), Quaternion.LookRotation(Vector3.forward), W, H + 2 * m, 0.01f, d + 0.6f, meta);
            UnityEngine.Object.DestroyImmediate(go);
        }

        static void Shot(Camera cam, string file, Vector3 pos, Quaternion rot, float wM, float hM, float near, float far, StringBuilder meta)
        {
            int w = Mathf.RoundToInt(wM * PxPerM), h = Mathf.RoundToInt(hM * PxPerM);
            cam.transform.SetPositionAndRotation(pos, rot);
            cam.orthographicSize = hM / 2f; cam.aspect = (float)w / h; cam.nearClipPlane = near; cam.farClipPlane = far;
            var rt = new RenderTexture(w, h, 24); cam.targetTexture = rt; cam.Render();
            RenderTexture.active = rt;
            var tex = new Texture2D(w, h, TextureFormat.RGB24, false); tex.ReadPixels(new Rect(0, 0, w, h), 0, 0); tex.Apply();
            File.WriteAllBytes(Path.Combine(OutDir, file + ".png"), tex.EncodeToPNG());
            RenderTexture.active = null; cam.targetTexture = null; UnityEngine.Object.DestroyImmediate(tex); rt.Release();
            Vector3 r = cam.transform.right, u = cam.transform.up;
            meta.AppendLine(string.Join("\t", file, w, h, PxPerM, pos.x, pos.y, pos.z,
                Mathf.Round(r.x), Mathf.Round(r.y), Mathf.Round(r.z), Mathf.Round(u.x), Mathf.Round(u.y), Mathf.Round(u.z)));
        }
    }
}
