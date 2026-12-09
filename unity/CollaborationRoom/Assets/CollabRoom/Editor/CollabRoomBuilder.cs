using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace CollabRoom.EditorTools
{
    /// <summary>
    /// Builds the Collaboration Room scene from the Scaniverse GLB scans in &lt;project&gt;/ScanData.
    /// Menu: Collab Room > Rebuild Scene From Scans
    /// Batch:  Unity.exe -batchmode -projectPath ... -executeMethod CollabRoom.EditorTools.CollabRoomBuilder.BuildAll -quit
    /// </summary>
    public static class CollabRoomBuilder
    {
        const string ScanDir = "ScanData";                       // project-root relative (outside Assets)
        const string GenDir = "Assets/CollabRoom/Generated";
        const string SceneDir = "Assets/CollabRoom/Scenes";
        const string ScenePath = SceneDir + "/CollaborationRoom.unity";

        // First entry is the default scan shown when the scene starts.
        // extraYaw: extra rotation (deg) after automatic alignment, so every scan faces the same way
        // (auto-alignment can only fix walls to the axes; it cannot tell the whiteboard end from the door end).
        static readonly (string file, string label, float extraYaw)[] Scans =
        {
            ("room", "Scan A (2025-10, detailed)", 0f),
            ("colaborate_room", "Scan B (2025-11)", 180f),
        };

        // ------------------------------------------------------------------ entry points

        [MenuItem("Collab Room/Rebuild Scene From Scans")]
        public static void BuildAll()
        {
            Directory.CreateDirectory(GenDir);
            Directory.CreateDirectory(SceneDir);

            var built = new List<(GameObject prefab, string label, RoomFrame frame)>();
            foreach (var (file, label, extraYaw) in Scans)
            {
                string glb = Path.Combine(ScanDir, file + ".glb");
                if (!File.Exists(glb)) { Debug.LogWarning($"[CollabRoom] Missing {glb}, skipped."); continue; }
                var prefab = ImportScan(glb, file, extraYaw, out var frame);
                built.Add((prefab, label, frame));
            }
            if (built.Count == 0) throw new Exception("[CollabRoom] No scans found in " + Path.GetFullPath(ScanDir));

            BuildScene(built);
            Debug.Log("[CollabRoom] Build finished: " + ScenePath);
        }

        /// <summary>Batch-mode helper: rebuild everything, then render preview PNGs to &lt;project&gt;/Previews.</summary>
        public static void BuildAndPreview()
        {
            BuildAll();
            RenderPreviews();
        }

        [MenuItem("Collab Room/Render Preview Images")]
        public static void RenderPreviews()
        {
            EditorSceneManager.OpenScene(ScenePath);
            var sw = UnityEngine.Object.FindAnyObjectByType<CollabRoom.ScanSwitcher>();
            var cam = sw.player.GetComponentInChildren<Camera>();
            Directory.CreateDirectory("Previews");
            for (int i = 0; i < sw.scans.Length; i++)
            {
                for (int j = 0; j < sw.scans.Length; j++) sw.scans[j].root.SetActive(i == j);
                var s = sw.scans[i];
                string n = s.root.name;
                Vector3 eye = s.spawnPosition + Vector3.up * sw.player.eyeHeight;
                RenderShot(cam, eye, Quaternion.Euler(5, s.spawnYaw, 0), 75, $"Previews/{n}_1_spawn.png");
                RenderShot(cam, eye, Quaternion.Euler(5, s.spawnYaw + 180, 0), 75, $"Previews/{n}_2_back.png");
                Vector3 over = new Vector3(0, 10, -7.5f);
                RenderShot(cam, over, Quaternion.LookRotation(-over), 60, $"Previews/{n}_3_overhead.png");
            }
            Debug.Log("[CollabRoom] Previews written to " + Path.GetFullPath("Previews"));
        }

        // ------------------------------------------------------------------ GLB import

        [Serializable] class Gltf { public Accessor[] accessors; public BufferView[] bufferViews; public GImage[] images; public GMesh[] meshes; }
        [Serializable] class Accessor { public int bufferView = -1; public int byteOffset; public int componentType; public int count; public string type; }
        [Serializable] class BufferView { public int buffer; public int byteOffset; public int byteLength; public int byteStride; }
        [Serializable] class GImage { public int bufferView = -1; public string mimeType; public string name; }
        [Serializable] class GMesh { public string name; public Primitive[] primitives; }
        [Serializable] class Primitive { public Attributes attributes; public int indices = -1; public int mode = 4; }
        [Serializable] class Attributes { public int POSITION = -1; public int TEXCOORD_0 = -1; }

        public struct RoomFrame
        {
            public float floorY, yawDeg; public Vector2 center, size;
        }

        static GameObject ImportScan(string glbPath, string name, float extraYaw, out RoomFrame frame)
        {
            byte[] data = File.ReadAllBytes(glbPath);
            if (BitConverter.ToUInt32(data, 0) != 0x46546C67) throw new Exception(glbPath + " is not a GLB file");
            string json = null; int binStart = -1;
            for (int off = 12; off + 8 <= data.Length;)
            {
                int len = BitConverter.ToInt32(data, off); uint type = BitConverter.ToUInt32(data, off + 4);
                if (type == 0x4E4F534A) json = Encoding.UTF8.GetString(data, off + 8, len);
                else if (type == 0x004E4942) binStart = off + 8;
                off += 8 + len;
            }
            var g = JsonUtility.FromJson<Gltf>(json);

            // --- geometry (glTF right-handed -> Unity left-handed: negate X, flip winding, flip V)
            var verts = new List<Vector3>(); var uvs = new List<Vector2>(); var tris = new List<int>();
            foreach (var m in g.meshes)
                foreach (var p in m.primitives)
                {
                    if (p.mode != 4) continue;
                    int baseV = verts.Count;
                    float[] pos = ReadFloats(data, binStart, g, p.attributes.POSITION, 3);
                    float[] tc = p.attributes.TEXCOORD_0 >= 0 ? ReadFloats(data, binStart, g, p.attributes.TEXCOORD_0, 2) : null;
                    int n = pos.Length / 3;
                    for (int i = 0; i < n; i++)
                    {
                        verts.Add(new Vector3(-pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
                        uvs.Add(tc != null ? new Vector2(tc[i * 2], 1f - tc[i * 2 + 1]) : Vector2.zero);
                    }
                    int[] idx = p.indices >= 0 ? ReadIndices(data, binStart, g, p.indices) : Sequence(n);
                    for (int t = 0; t + 2 < idx.Length; t += 3)
                    { tris.Add(baseV + idx[t]); tris.Add(baseV + idx[t + 2]); tris.Add(baseV + idx[t + 1]); }
                }

            // --- align: floor to y=0, walls to X/Z axes, long side along Z, room centre at origin
            frame = AnalyzeAndAlign(verts, tris);
            if (Mathf.Abs(extraYaw) > 0.01f)
            {
                Quaternion q2 = Quaternion.Euler(0, extraYaw, 0);
                for (int i = 0; i < verts.Count; i++) verts[i] = q2 * verts[i];
                frame.yawDeg += extraYaw;
                if (Mathf.Abs(Mathf.DeltaAngle(extraYaw, 90f)) < 1f || Mathf.Abs(Mathf.DeltaAngle(extraYaw, -90f)) < 1f)
                    frame.size = new Vector2(frame.size.y, frame.size.x);
            }

            var mesh = new Mesh { name = name, indexFormat = IndexFormat.UInt32 };
            mesh.SetVertices(verts);
            mesh.SetUVs(0, uvs);
            mesh.SetTriangles(tris, 0);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            string meshPath = $"{GenDir}/{name}_mesh.asset";
            AssetDatabase.DeleteAsset(meshPath);
            AssetDatabase.CreateAsset(mesh, meshPath);

            // --- texture (embedded JPEG/PNG)
            Texture2D tex = null;
            if (g.images != null && g.images.Length > 0 && g.images[0].bufferView >= 0)
            {
                var bv = g.bufferViews[g.images[0].bufferView];
                string ext = g.images[0].mimeType == "image/png" ? ".png" : ".jpg";
                string texPath = $"{GenDir}/{name}_albedo{ext}";
                using (var fs = File.Create(texPath)) fs.Write(data, binStart + bv.byteOffset, bv.byteLength);
                AssetDatabase.ImportAsset(texPath, ImportAssetOptions.ForceSynchronousImport);
                var ti = (TextureImporter)AssetImporter.GetAtPath(texPath);
                ti.maxTextureSize = 8192;
                ti.textureCompression = TextureImporterCompression.Compressed;
                ti.mipmapEnabled = true;
                ti.anisoLevel = 4;
                ti.wrapMode = TextureWrapMode.Clamp;
                ti.sRGBTexture = true;
                ti.SaveAndReimport();
                tex = AssetDatabase.LoadAssetAtPath<Texture2D>(texPath);
            }

            // --- unlit material (the scan texture already contains the real lighting)
            Shader sh = null; string texProp = "_MainTex";
            if (GraphicsSettings.currentRenderPipeline != null) { sh = Shader.Find("Universal Render Pipeline/Unlit"); texProp = "_BaseMap"; }
            if (sh == null) { sh = Shader.Find("Unlit/Texture"); texProp = "_MainTex"; }
            var mat = new Material(sh) { name = name + "_mat" };
            if (tex != null) { mat.SetTexture(texProp, tex); mat.mainTexture = tex; }
            string matPath = $"{GenDir}/{name}_mat.mat";
            AssetDatabase.DeleteAsset(matPath);
            AssetDatabase.CreateAsset(mat, matPath);

            // --- prefab
            var go = new GameObject(name);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            var mr = go.AddComponent<MeshRenderer>();
            mr.sharedMaterial = mat;
            mr.shadowCastingMode = ShadowCastingMode.Off;
            mr.receiveShadows = false;
            go.AddComponent<MeshCollider>().sharedMesh = mesh;
            string prefabPath = $"{GenDir}/{name}.prefab";
            var prefab = PrefabUtility.SaveAsPrefabAsset(go, prefabPath);
            UnityEngine.Object.DestroyImmediate(go);

            Debug.Log($"[CollabRoom] {name}: {verts.Count} verts, {tris.Count / 3} tris, texture {(tex ? tex.width + "x" + tex.height : "none")}, " +
                      $"floor={frame.floorY:F3} yaw={frame.yawDeg:F2} size={frame.size.x:F2}x{frame.size.y:F2}m");
            return prefab;
        }

        static float[] ReadFloats(byte[] d, int bin, Gltf g, int accIdx, int comps)
        {
            var a = g.accessors[accIdx]; var bv = g.bufferViews[a.bufferView];
            if (a.componentType != 5126) throw new Exception("Only float vertex attributes are supported");
            int stride = bv.byteStride > 0 ? bv.byteStride : comps * 4;
            int start = bin + bv.byteOffset + a.byteOffset;
            var r = new float[a.count * comps];
            for (int i = 0; i < a.count; i++)
                for (int c = 0; c < comps; c++)
                    r[i * comps + c] = BitConverter.ToSingle(d, start + i * stride + c * 4);
            return r;
        }

        static int[] ReadIndices(byte[] d, int bin, Gltf g, int accIdx)
        {
            var a = g.accessors[accIdx]; var bv = g.bufferViews[a.bufferView];
            int start = bin + bv.byteOffset + a.byteOffset;
            var r = new int[a.count];
            for (int i = 0; i < a.count; i++)
                r[i] = a.componentType == 5125 ? (int)BitConverter.ToUInt32(d, start + i * 4)
                     : a.componentType == 5123 ? BitConverter.ToUInt16(d, start + i * 2)
                     : d[start + i];
            return r;
        }

        static int[] Sequence(int n) { var r = new int[n]; for (int i = 0; i < n; i++) r[i] = i; return r; }

        // ------------------------------------------------------------------ alignment

        static RoomFrame AnalyzeAndAlign(List<Vector3> v, List<int> t)
        {
            int nt = t.Count / 3;
            var cen = new Vector3[nt]; var nrm = new Vector3[nt]; var area = new float[nt];
            float minY = float.MaxValue;
            for (int i = 0; i < nt; i++)
            {
                Vector3 a = v[t[i * 3]], b = v[t[i * 3 + 1]], c = v[t[i * 3 + 2]];
                Vector3 cr = Vector3.Cross(b - a, c - a);
                area[i] = cr.magnitude * 0.5f;
                nrm[i] = area[i] > 1e-12f ? cr.normalized : Vector3.zero;
                cen[i] = (a + b + c) / 3f;
                minY = Mathf.Min(minY, cen[i].y);
            }

            // Floor height: area-weighted peak of upward-facing triangles in the lowest 1.5 m.
            const float bin = 0.02f; var fh = new float[75];
            for (int i = 0; i < nt; i++)
            {
                if (Mathf.Abs(nrm[i].y) < 0.85f) continue;
                int k = (int)((cen[i].y - minY) / bin);
                if (k >= 0 && k < fh.Length) fh[k] += area[i];
            }
            int fk = ArgMax(fh); float floorY = minY + (fk + 0.5f) * bin;

            // Wall direction: area-weighted histogram of vertical-face headings modulo 90 deg.
            var ah = new float[180];
            for (int i = 0; i < nt; i++)
            {
                if (Mathf.Abs(nrm[i].y) > 0.15f) continue;
                float h = Mathf.Atan2(nrm[i].x, nrm[i].z) * Mathf.Rad2Deg;
                h = ((h % 90f) + 90f) % 90f;
                ah[(int)(h * 2f) % 180] += area[i];
            }
            var sm = new float[180];
            for (int k = 0; k < 180; k++) for (int o = -3; o <= 3; o++) sm[k] += ah[(k + o + 180) % 180];
            float yaw = -(ArgMax(sm) * 0.5f + 0.25f);

            // Rotate, then decide long axis and centre from the walls (robust weighted quantiles).
            Quaternion q = Quaternion.Euler(0, yaw, 0);
            var xs = new List<(float, float)>(); var zs = new List<(float, float)>();
            for (int i = 0; i < nt; i++)
            {
                if (Mathf.Abs(nrm[i].y) > 0.3f) continue;
                Vector3 p = q * cen[i]; xs.Add((p.x, area[i])); zs.Add((p.z, area[i]));
            }
            float x10 = WQuantile(xs, 0.1f), x90 = WQuantile(xs, 0.9f), z10 = WQuantile(zs, 0.1f), z90 = WQuantile(zs, 0.9f);
            if (x90 - x10 > z90 - z10)
            {
                yaw += 90f; q = Quaternion.Euler(0, yaw, 0);
                // (x,z) -> rotate +90 about Y : x' = z, z' = -x
                float nx10 = z10, nx90 = z90, nz10 = -x90, nz90 = -x10;
                x10 = nx10; x90 = nx90; z10 = nz10; z90 = nz90;
            }
            var c2 = new Vector2(WQuantile(Rotated(cen, area, q, true), 0.5f), WQuantile(Rotated(cen, area, q, false), 0.5f));

            for (int i = 0; i < v.Count; i++)
            {
                Vector3 p = q * v[i];
                v[i] = new Vector3(p.x - c2.x, p.y - floorY, p.z - c2.y);
            }
            return new RoomFrame { floorY = floorY, yawDeg = yaw, center = c2, size = new Vector2(x90 - x10, z90 - z10) };
        }

        static List<(float, float)> Rotated(Vector3[] cen, float[] area, Quaternion q, bool x)
        {
            var r = new List<(float, float)>(cen.Length);
            for (int i = 0; i < cen.Length; i++) { Vector3 p = q * cen[i]; r.Add((x ? p.x : p.z, area[i])); }
            return r;
        }

        static float WQuantile(List<(float v, float w)> items, float q)
        {
            items.Sort((a, b) => a.v.CompareTo(b.v));
            double total = 0; foreach (var it in items) total += it.w;
            double acc = 0, target = total * q;
            foreach (var it in items) { acc += it.w; if (acc >= target) return it.v; }
            return items.Count > 0 ? items[items.Count - 1].v : 0f;
        }

        static int ArgMax(float[] a) { int k = 0; for (int i = 1; i < a.Length; i++) if (a[i] > a[k]) k = i; return k; }

        // ------------------------------------------------------------------ scene

        static void BuildScene(List<(GameObject prefab, string label, RoomFrame frame)> built)
        {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            RenderSettings.skybox = null;
            RenderSettings.ambientMode = AmbientMode.Flat;
            RenderSettings.ambientLight = Color.white;

            var roomsRoot = new GameObject("Rooms");
            var switcher = roomsRoot.AddComponent<CollabRoom.ScanSwitcher>();
            var entries = new List<CollabRoom.ScanSwitcher.ScanEntry>();
            var instances = new List<GameObject>();
            foreach (var b in built)
            {
                var inst = (GameObject)PrefabUtility.InstantiatePrefab(b.prefab, scene);
                inst.transform.SetParent(roomsRoot.transform, false);
                instances.Add(inst);
            }
            for (int i = 0; i < built.Count; i++)
            {
                for (int j = 0; j < instances.Count; j++) instances[j].SetActive(i == j);
                Physics.SyncTransforms();
                var f = built[i].frame;
                // Stand near one short end of the room and look along the long (Z) axis.
                var target = new Vector3(0, 0, -0.3f * f.size.y);
                Vector3 spawn = FindSpawn(target);
                Vector3 look = -spawn; look.y = 0;
                float spawnYaw = look.sqrMagnitude > 0.01f ? Mathf.Atan2(look.x, look.z) * Mathf.Rad2Deg : 0f;
                entries.Add(new CollabRoom.ScanSwitcher.ScanEntry
                { label = built[i].label, root = instances[i], spawnPosition = spawn, spawnYaw = spawnYaw });
                Debug.Log($"[CollabRoom] spawn for {instances[i].name}: {spawn} yaw {spawnYaw:F1}");
            }
            for (int j = 0; j < instances.Count; j++) instances[j].SetActive(j == 0);
            switcher.scans = entries.ToArray();
            switcher.activeIndex = 0;

            // Invisible safety floor under the scan (catches holes in the scanned floor).
            var safety = new GameObject("FloorSafetyNet");
            var box = safety.AddComponent<BoxCollider>();
            box.center = new Vector3(0, -0.06f, 0); box.size = new Vector3(60, 0.1f, 60);

            // Player
            var player = new GameObject("Player");
            var cc = player.AddComponent<CharacterController>();
            cc.height = 1.7f; cc.radius = 0.25f; cc.center = new Vector3(0, 0.85f, 0);
            cc.stepOffset = 0.3f; cc.slopeLimit = 50f; cc.skinWidth = 0.03f;
            var fpc = player.AddComponent<CollabRoom.FirstPersonController>();
            var camGo = new GameObject("Main Camera") { tag = "MainCamera" };
            camGo.transform.SetParent(player.transform, false);
            camGo.transform.localPosition = new Vector3(0, fpc.eyeHeight, 0);
            var cam = camGo.AddComponent<Camera>();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.07f, 0.07f, 0.09f);
            cam.nearClipPlane = 0.03f; cam.farClipPlane = 200f; cam.fieldOfView = 70f;
            camGo.AddComponent<AudioListener>();
            fpc.cameraPivot = camGo.transform;
            player.transform.SetPositionAndRotation(entries[0].spawnPosition, Quaternion.Euler(0, entries[0].spawnYaw, 0));
            switcher.player = fpc;

            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            AssetDatabase.SaveAssets();
        }

        static Vector3 FindSpawn(Vector3 target)
        {
            const float step = 0.2f;
            for (int ring = 0; ring <= 25; ring++)
            {
                int samples = ring == 0 ? 1 : ring * 8;
                for (int s = 0; s < samples; s++)
                {
                    float ang = s * Mathf.PI * 2f / samples;
                    Vector3 p = target + new Vector3(Mathf.Cos(ang), 0, Mathf.Sin(ang)) * ring * step;
                    if (!Physics.Raycast(new Vector3(p.x, 2.4f, p.z), Vector3.down, out var hit, 3.5f)) continue;
                    if (Mathf.Abs(hit.point.y) > 0.15f) continue;                       // landed on furniture, not floor
                    Vector3 f = hit.point;
                    if (Physics.CheckCapsule(f + Vector3.up * 0.45f, f + Vector3.up * 1.6f, 0.35f)) continue; // not enough room
                    return f + Vector3.up * 0.02f;
                }
            }
            Debug.LogWarning("[CollabRoom] No free floor spot found, spawning at target.");
            return target + Vector3.up * 0.05f;
        }

        // ------------------------------------------------------------------ preview rendering

        static void RenderShot(Camera cam, Vector3 pos, Quaternion rot, float fov, string path)
        {
            const int w = 1280, h = 720;
            var rt = new RenderTexture(w, h, 24);
            cam.transform.SetPositionAndRotation(pos, rot);
            float oldFov = cam.fieldOfView; cam.fieldOfView = fov;
            cam.targetTexture = rt;
            cam.Render();
            RenderTexture.active = rt;
            var tex = new Texture2D(w, h, TextureFormat.RGB24, false);
            tex.ReadPixels(new Rect(0, 0, w, h), 0, 0);
            tex.Apply();
            File.WriteAllBytes(path, tex.EncodeToPNG());
            RenderTexture.active = null; cam.targetTexture = null; cam.fieldOfView = oldFov;
            UnityEngine.Object.DestroyImmediate(tex); rt.Release(); UnityEngine.Object.DestroyImmediate(rt);
        }
    }
}
