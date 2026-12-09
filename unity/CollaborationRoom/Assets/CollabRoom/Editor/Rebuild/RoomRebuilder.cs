using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Rendering;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using Debug = UnityEngine.Debug;

namespace CollabRoom.EditorTools.Rebuild
{
    /// <summary>Builds the clean procedural collaboration room scene, bakes it and renders previews.</summary>
    public static class RoomRebuilder
    {
        // ------------------------------------------------------------------ dimensions
        const float X0 = -2.69f, X1 = 2.51f, Z0 = -3.78f, Z1 = 4.45f, H = 2.78f;
        const float WT = 0.12f, ET = 0.30f, DH = 2.05f, CW = 2.1f;

        const string ScenePath = "Assets/CollabRoom/Scenes/CollaborationRoom_Rebuilt.unity";
        const string ScanScenePath = "Assets/CollabRoom/Scenes/CollaborationRoom.unity";
        const string LightingPath = "Assets/CollabRoom/Scenes/RebuiltLighting.lighting";
        const string RpPath = "Assets/Settings/PC_RPAsset.asset";
        const string GlobalSettingsPath = "Assets/Settings/UniversalRenderPipelineGlobalSettings.asset";

        const StaticEditorFlags StaticFlags = StaticEditorFlags.ContributeGI | StaticEditorFlags.ReflectionProbeStatic |
                                              StaticEditorFlags.BatchingStatic | StaticEditorFlags.OccluderStatic | StaticEditorFlags.OccludeeStatic;

        const StaticEditorFlags ChairFlags = StaticEditorFlags.ContributeGI | StaticEditorFlags.ReflectionProbeStatic;

        static Vector3[] corridorLights = new Vector3[0];

        static void Log(string s) => Debug.Log("[Rebuild] " + s);

        // ================================================================== URP setup

        [MenuItem("Collab Room/Rebuilt/1 Setup URP")]
        public static void SetupUrp()
        {
            var rp = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(RpPath);
            if (rp == null) throw new Exception("Missing " + RpPath);
            rp.msaaSampleCount = 4;
            EditorUtility.SetDirty(rp);
            GraphicsSettings.defaultRenderPipeline = rp;
            int cur = QualitySettings.GetQualityLevel();
            for (int i = 0; i < QualitySettings.names.Length; i++)
            {
                QualitySettings.SetQualityLevel(i, false);
                QualitySettings.renderPipeline = rp;
            }
            QualitySettings.SetQualityLevel(cur, false);

            var gs = AssetDatabase.LoadAssetAtPath<RenderPipelineGlobalSettings>(GlobalSettingsPath);
            if (gs != null)
            {
                try { EditorGraphicsSettings.SetRenderPipelineGlobalSettingsAsset<UniversalRenderPipeline>(gs); Log("Global settings registered."); }
                catch (Exception e) { Log("Global settings registration failed: " + e.Message); }
            }
            else Log("Global settings asset not found.");

            PlayerSettings.colorSpace = ColorSpace.Linear;
            AssetDatabase.SaveAssets();

            // convert scan materials so the old scene is not pink
            int n = 0;
            foreach (var guid in AssetDatabase.FindAssets("t:Material", new[] { "Assets/CollabRoom/Generated" }))
            {
                var path = AssetDatabase.GUIDToAssetPath(guid);
                var m = AssetDatabase.LoadAssetAtPath<Material>(path);
                if (m == null) continue;
                Texture tex = m.HasProperty("_MainTex") ? m.GetTexture("_MainTex") : null;
                if (tex == null && m.HasProperty("_BaseMap")) tex = m.GetTexture("_BaseMap");
                m.shader = Shader.Find("Universal Render Pipeline/Unlit");
                m.SetTexture("_BaseMap", tex);
                m.SetColor("_BaseColor", Color.white);
                EditorUtility.SetDirty(m); n++;
            }
            AssetDatabase.SaveAssets();
            Log($"URP set up (MSAA 4x, linear, {n} scan materials converted). Pipeline now: {GraphicsSettings.defaultRenderPipeline}");
        }

        // ================================================================== geometry helpers

        struct Hole { public float a, b, y0, y1; public Hole(float a, float b, float y0, float y1) { this.a = a; this.b = b; this.y0 = y0; this.y1 = y1; } }

        static void B(MeshKit k, Material m, float x0, float x1, float y0, float y1, float z0, float z1, params Vector3[] skip)
        {
            if (x1 - x0 < 1e-5f || y1 - y0 < 1e-5f || z1 - z0 < 1e-5f) return;
            k.Box(m, new Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), new Vector3(x1 - x0, y1 - y0, z1 - z0), skip);
        }

        static void Wall(MeshKit k, Material m, bool alongX, float f0, float f1, float s0, float s1, float y0, float y1, params Hole[] holes)
        {
            var cuts = new SortedSet<float> { s0, s1 };
            foreach (var h in holes) { if (h.a > s0 && h.a < s1) cuts.Add(h.a); if (h.b > s0 && h.b < s1) cuts.Add(h.b); }
            var l = cuts.ToList();
            for (int i = 0; i < l.Count - 1; i++)
            {
                float sa = l[i], sb = l[i + 1];
                if (sb - sa < 1e-4f) continue;
                var ranges = new List<Vector2> { new Vector2(y0, y1) };
                foreach (var h in holes)
                {
                    if (h.a > sa + 1e-4f || h.b < sb - 1e-4f) continue;
                    var next = new List<Vector2>();
                    foreach (var r in ranges)
                    {
                        if (h.y1 <= r.x || h.y0 >= r.y) { next.Add(r); continue; }
                        if (h.y0 > r.x) next.Add(new Vector2(r.x, h.y0));
                        if (h.y1 < r.y) next.Add(new Vector2(h.y1, r.y));
                    }
                    ranges = next;
                }
                foreach (var r in ranges)
                {
                    if (alongX) B(k, m, sa, sb, r.x, r.y, f0, f1);
                    else B(k, m, f0, f1, r.x, r.y, sa, sb);
                }
            }
        }

        static Matrix4x4 TRS(Vector3 p, Vector3 euler) => Matrix4x4.TRS(p, Quaternion.Euler(euler), Vector3.one);

        static GameObject Part(string name, MeshKit k, Transform parent, bool isStatic, bool lightmaps, bool collider = false)
        {
            var go = FurnitureKit.MakeObject(name, k, isStatic && lightmaps);
            go.transform.SetParent(parent, false);
            var mr = go.GetComponent<MeshRenderer>();
            if (isStatic)
            {
                GameObjectUtility.SetStaticEditorFlags(go, StaticFlags);
                mr.receiveGI = lightmaps ? ReceiveGI.Lightmaps : ReceiveGI.LightProbes;
            }
            if (collider) go.AddComponent<MeshCollider>().sharedMesh = go.GetComponent<MeshFilter>().sharedMesh;
            return go;
        }

        static GameObject GlassPart(string name, MeshKit k, Transform parent, List<Bounds> colliders)
        {
            var go = Part(name, k, parent, false, false);
            var mr = go.GetComponent<MeshRenderer>();
            mr.shadowCastingMode = ShadowCastingMode.Off; mr.receiveShadows = false;
            foreach (var b in colliders)
            {
                var bc = go.AddComponent<BoxCollider>(); bc.center = b.center; bc.size = b.size;
            }
            return go;
        }

        static GameObject Child(string name, Transform parent)
        {
            var go = new GameObject(name); go.transform.SetParent(parent, false); return go;
        }

        // ================================================================== build

        [MenuItem("Collab Room/Rebuilt/2 Build Scene")]
        public static void Build()
        {
            FurnitureKit.EnsureLayers();
            MatKit.ClearCache();
            Directory.CreateDirectory(MatKit.Root);
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            var root = new GameObject("CollaborationRoom");
            var room = Child("Room", root.transform);
            var furn = Child("Furniture", root.transform);
            var corr = Child("Corridor", root.transform);
            var outside = Child("Outside", root.transform);
            var lighting = Child("Lighting", root.transform);

            BuildRoomShell(room.transform);
            BuildWindows(room.transform);
            BuildWhiteboards(room.transform);
            BuildCabinet(room.transform);
            var lightSwitch = BuildLightSwitch(room.transform);
            BuildPartitions(room.transform);
            BuildCurtains(room.transform);
            BuildCeilingFixtures(room.transform);
            BuildFurniture(furn.transform);
            furn.gameObject.AddComponent<ChairResetter>();
            BuildCorridor(corr.transform);
            BuildOutside(outside.transform);
            BuildLighting(lighting.transform);

            // scan reference
            var scanPrefab = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/CollabRoom/Generated/room.prefab");
            GameObject scan;
            if (scanPrefab != null)
            {
                scan = (GameObject)PrefabUtility.InstantiatePrefab(scanPrefab);
                scan.name = "ScanReference";
                foreach (var mc in scan.GetComponentsInChildren<MeshCollider>(true)) mc.enabled = false;
            }
            else { scan = new GameObject("ScanReference"); Log("WARNING: scan prefab missing."); }
            scan.SetActive(false);

            var ctrl = lighting.gameObject.AddComponent<RoomLightingController>();
            var panelMat = MatKit.LightPanel();
            ctrl.panelMaterial = panelMat;
            ctrl.panelEmissionOn = panelMat.GetColor("_EmissionColor");
            ctrl.reflectionProbe = lighting.GetComponentInChildren<ReflectionProbe>();
            ctrl.lightsOn = true;
            lightSwitch.controller = ctrl;

            var player = BuildPlayer();
            player.GetComponentInChildren<Camera>().gameObject.AddComponent<PlayerInteractor>();

            var hud = new GameObject("HUD");
            var rh = hud.AddComponent<RoomHud>();
            rh.rebuilt = new[] { root }; rh.scan = scan;

            Physics.SyncTransforms();
            var spawn = FindSpawn(new Vector3(1.95f, 0, -3.0f));
            Vector3 look = new Vector3(0, 0, 2f) - spawn; look.y = 0;
            float yaw = Mathf.Atan2(look.x, look.z) * Mathf.Rad2Deg;
            player.transform.SetPositionAndRotation(spawn, Quaternion.Euler(0, yaw, 0));
            Log($"Spawn {spawn} yaw {yaw:F1}");

            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[]
            {
                new EditorBuildSettingsScene(ScenePath, true),
                new EditorBuildSettingsScene(ScanScenePath, true)
            };
            AssetDatabase.SaveAssets();
            Log("Scene built: " + ScenePath);
        }

        // ------------------------------------------------------------------ room shell

        static void BuildRoomShell(Transform room)
        {
            var k = new MeshKit();
            var carpet = MatKit.Carpet(); var alu = MatKit.Aluminium();
            B(k, carpet, X0, X1, -0.1f, 0f, Z0, Z1, Vector3.down);
            B(k, alu, X1, X1 + WT, -0.1f, 0.005f, Z0, -0.60f);
            B(k, alu, -0.42f, X1 + WT, -0.1f, 0.005f, Z0 - WT, Z0);
            Part("Floor", k, room, true, true, true);

            k = new MeshKit();
            B(k, MatKit.CeilingTile(), X0, X1, H, H + 0.1f, Z0, Z1);
            Part("Ceiling", k, room, true, true);

            k = new MeshKit();
            var wp = MatKit.WallPaint();
            // walls stop exactly at floor/ceiling: overlapping the slabs made coplanar faces -> invalid lightmap texels -> dark smudges
            float wy0 = 0f, wy1 = H;
            Wall(k, wp, false, X0 - ET, X0, Z0 - WT, Z1 + WT, wy0, wy1, new Hole(-3.72f, 1.55f, 1.0f, 2.66f), new Hole(2.62f, 4.40f, 1.0f, 2.66f));
            Wall(k, wp, true, Z1, Z1 + WT, X0, X1 + WT, wy0, wy1);
            Wall(k, wp, true, Z0 - WT, Z0, X0, X1 + WT, wy0, wy1, new Hole(-0.42f, X1, 0f, DH));
            Wall(k, wp, false, X1, X1 + WT, Z0, Z1, wy0, wy1, new Hole(Z0, -0.60f, 0f, DH));
            var bb = MatKit.Baseboard(); const float bh = 0.06f, bt = 0.012f;
            B(k, bb, X0, X0 + bt, 0, bh, Z0, Z1);
            B(k, bb, X0, X1, 0, bh, Z1 - bt, Z1);
            B(k, bb, X0, -0.42f, 0, bh, Z0, Z0 + bt);
            B(k, bb, X1 - bt, X1, 0, bh, -0.02f, Z1);
            Part("Walls", k, room, true, true, true);
        }

        // ------------------------------------------------------------------ windows

        static void BuildWindows(Transform room)
        {
            var alu = MatKit.Aluminium(); var sill = MatKit.SillBoard();
            var kf = new MeshKit(); var kb = new MeshKit(); var kg = new MeshKit();
            var colliders = new List<Bounds>();
            var gm = MatKit.GlassPane();
            float gx = X0 - 0.17f;
            var spans = new[] { (-3.72f, 1.55f), (2.62f, 4.40f) };
            for (int w = 0; w < spans.Length; w++)
            {
                float zA = spans[w].Item1, zB = spans[w].Item2;
                B(kf, sill, X0 - 0.17f, X0 + 0.03f, 1.0f, 1.025f, zA - 0.02f, zB + 0.02f);
                float fx0 = gx - 0.035f, fx1 = gx + 0.035f;
                B(kf, alu, fx0, fx1, 2.62f, 2.66f, zA, zB);
                B(kf, alu, fx0, fx1, 1.025f, 1.065f, zA, zB);
                B(kf, alu, fx0, fx1, 1.065f, 2.62f, zA, zA + 0.04f);
                B(kf, alu, fx0, fx1, 1.065f, 2.62f, zB - 0.04f, zB);
                int n = Mathf.Max(1, Mathf.RoundToInt((zB - zA) / 0.95f));
                float pw = (zB - zA) / n;
                for (int i = 1; i < n; i++)
                {
                    float zc = zA + i * pw;
                    B(kf, alu, fx0, fx1, 1.065f, 2.62f, zc - 0.0225f, zc + 0.0225f);
                }
                B(kg, gm, gx - 0.003f, gx + 0.003f, 1.065f, 2.62f, zA, zB);
                colliders.Add(new Bounds(new Vector3(gx, (1.0f + 2.66f) / 2, (zA + zB) / 2), new Vector3(0.05f, 1.66f, zB - zA)));
                float[] bottoms = { 1.05f, 1.05f, 1.50f, 1.50f, 1.60f, 1.60f };
                for (int i = 0; i < n; i++)
                {
                    float zc = zA + (i + 0.5f) * pw;
                    kb.Xf = TRS(new Vector3(X0 - 0.06f, 0, zc), new Vector3(0, 90, 0));
                    if (w == 0) FurnitureKit.Blind(kb, pw - 0.01f, 2.64f, bottoms[i % bottoms.Length], 40f);
                    else FurnitureKit.BlindRaised(kb, pw - 0.01f, 2.64f, 0.22f);
                }
                kb.Xf = Matrix4x4.identity;
            }
            Part("Windows", kf, room, true, false);
            Part("Blinds", kb, room, true, false);
            GlassPart("WindowGlass", kg, room, colliders);
        }

        // ------------------------------------------------------------------ whiteboards

        static void BuildWhiteboards(Transform room)
        {
            var kw = new MeshKit();
            var wood = MatKit.WoodPanel();
            float[][] secs = { new[] { X0, -1.212f }, new[] { -1.208f, 1.138f }, new[] { 1.142f, X1 } };
            foreach (var s in secs) B(kw, wood, s[0], s[1], 2.06f, H, Z1 - 0.018f, Z1);
            Part("WhiteboardPanels", kw, room, true, true);

            var k = new MeshKit();
            var wb = MatKit.Whiteboard(); var alu = MatKit.Aluminium();
            float[][] boards = { new[] { -2.52f, -1.23f }, new[] { -1.19f, 1.12f }, new[] { 1.16f, 2.43f } };
            const float y0 = 0.97f, y1 = 2.03f;
            foreach (var b in boards)
            {
                float x0 = b[0], x1 = b[1], cx = (x0 + x1) / 2, w = x1 - x0;
                B(k, wb, x0, x1, y0, y1, Z1 - 0.02f, Z1);
                B(k, alu, x0, x1, y0, y0 + 0.02f, Z1 - 0.028f, Z1);
                B(k, alu, x0, x1, y1 - 0.02f, y1, Z1 - 0.028f, Z1);
                B(k, alu, x0, x0 + 0.02f, y0 + 0.02f, y1 - 0.02f, Z1 - 0.028f, Z1);
                B(k, alu, x1 - 0.02f, x1, y0 + 0.02f, y1 - 0.02f, Z1 - 0.028f, Z1);
                k.Box(alu, new Vector3(cx, 0.955f, Z1 - 0.06f), new Vector3(w, 0.012f, 0.07f));
                k.Box(alu, new Vector3(cx, 0.97f, Z1 - 0.093f), new Vector3(w, 0.02f, 0.006f));
            }
            Part("Whiteboards", k, room, true, true);      // large flat surfaces: lightmapped, not probe-lit
        }

        // ------------------------------------------------------------------ electrical cabinet

        static void BuildCabinet(Transform room)
        {
            var k = new MeshKit();
            var paint = MatKit.CabinetPaint(); var chrome = MatKit.Chrome(); var wp = MatKit.WhitePlastic();
            float xa = X1 - 0.04f;
            B(k, paint, xa, X1, 0.05f, 1.2f, -0.58f, -0.02f);
            B(k, paint, xa, X1, 1.22f, 2.2f, -0.58f, -0.02f);
            B(k, paint, xa, X1, 2.22f, 2.48f, -0.58f, -0.02f);
            var cols = new[] { new Color(0.9f, 0.1f, 0.08f), new Color(0.1f, 0.85f, 0.2f), new Color(1f, 0.65f, 0.05f) };
            var keys = new[] { "LampRed", "LampGreen", "LampAmber" };
            float[] zs = { -0.40f, -0.30f, -0.20f };
            for (int i = 0; i < 3; i++)
                k.Cylinder(MatKit.Indicator(keys[i], cols[i]), new Vector3(xa, 2.38f, zs[i]), new Vector3(xa - 0.012f, 2.38f, zs[i]), 0.012f, -1, 14);
            B(k, chrome, xa - 0.012f, xa, 0.60f, 0.72f, -0.10f, -0.085f);
            B(k, chrome, xa - 0.012f, xa, 1.55f, 1.67f, -0.10f, -0.085f);
            k.Box(wp, new Vector3(X1 - 0.042f, 0.80f, -0.20f), new Vector3(0.002f, 0.20f, 0.15f));   // paper notice
            Part("Cabinet", k, room, true, false);
        }

        // ------------------------------------------------------------------ light switch

        static LightSwitch BuildLightSwitch(Transform room)
        {
            var wp = MatKit.WhitePlastic();
            // root-local space: x = 0 is the cabinet front face, the switch faces -X (into the room)
            var kp = new MeshKit();
            kp.RoundedBox(wp, new Vector3(-0.004f, 0, 0), new Vector3(0.008f, 0.12f, 0.07f), 0.003f);
            var root = FurnitureKit.MakeObject("LightSwitch", kp, false);
            root.transform.SetParent(room, false);
            root.transform.position = new Vector3(X1 - 0.04f, 0.95f, -0.42f);
            Prep(root);
            var bc = root.AddComponent<BoxCollider>(); bc.center = new Vector3(-0.02f, 0, 0); bc.size = new Vector3(0.04f, 0.14f, 0.09f);

            // rocker: pivot at the plate centre, mesh centred 0.004 in front of that pivot (front face at x = -0.014)
            var kr = new MeshKit();
            kr.RoundedBox(wp, new Vector3(-0.004f, 0, 0), new Vector3(0.012f, 0.06f, 0.045f), 0.004f);
            var rocker = FurnitureKit.MakeObject("LightSwitchRocker", kr, false);
            rocker.name = "Rocker";
            rocker.transform.SetParent(root.transform, false);
            rocker.transform.localPosition = new Vector3(-0.004f, 0, 0);
            Prep(rocker);

            var kl = new MeshKit();
            kl.Cylinder(MatKit.Indicator("PilotLed", new Color(0.2f, 1f, 0.3f)), new Vector3(-0.007f, -0.045f, 0), new Vector3(-0.0105f, -0.045f, 0), 0.003f, -1, 12);
            var led = FurnitureKit.MakeObject("LightSwitchPilotLed", kl, false);
            led.name = "PilotLed";
            led.transform.SetParent(root.transform, false);
            Prep(led);

            var sw = root.AddComponent<LightSwitch>();
            sw.rocker = rocker.transform; sw.pilotLed = led.GetComponent<Renderer>(); sw.tilt = 8f;
            return sw;
        }

        static void Prep(GameObject go)
        {
            var mr = go.GetComponent<MeshRenderer>();
            mr.shadowCastingMode = ShadowCastingMode.Off; mr.receiveShadows = false;
            mr.receiveGI = ReceiveGI.LightProbes; mr.lightProbeUsage = LightProbeUsage.BlendProbes;
        }

        // ------------------------------------------------------------------ partitions

        static void Partition(Transform parent, string name, bool alongZ, float plane, float s0, float s1,
            float[][] posts, float[][] bays, float[] door, float handleS)
        {
            var alu = MatKit.Aluminium(); var chrome = MatKit.Chrome(); var gm = MatKit.GlassPane();
            var kf = new MeshKit(); var kg = new MeshKit(); var cols = new List<Bounds>();
            // box in (s along run, y, p across thickness) space
            Action<MeshKit, Material, float, float, float, float, float, float> Pb = (kk, m, sa, sb, ya, yb, pa, pb) =>
            {
                float sl = Mathf.Min(sa, sb), sh = Mathf.Max(sa, sb), pl = Mathf.Min(pa, pb), ph = Mathf.Max(pa, pb);
                if (alongZ) B(kk, m, pl, ph, ya, yb, sl, sh); else B(kk, m, sl, sh, ya, yb, pl, ph);
            };
            Action<float, float, float, float> GlassBox = (sa, sb, ya, yb) =>
            {
                Pb(kg, gm, sa, sb, ya, yb, plane - 0.003f, plane + 0.003f);
                Vector3 c = alongZ ? new Vector3(plane, (ya + yb) / 2, (sa + sb) / 2) : new Vector3((sa + sb) / 2, (ya + yb) / 2, plane);
                Vector3 sz = alongZ ? new Vector3(0.05f, yb - ya, sb - sa) : new Vector3(sb - sa, yb - ya, 0.05f);
                cols.Add(new Bounds(c, sz));
            };
            foreach (var p in posts) Pb(kf, alu, p[0], p[1], 0f, DH, plane - 0.05f, plane + 0.05f);
            Pb(kf, alu, s0, s1, DH - 0.05f, DH, plane - 0.05f, plane + 0.05f);
            Pb(kf, alu, s0, s1, 0f, 0.02f, plane - 0.05f, plane + 0.05f);
            foreach (var b in bays) GlassBox(b[0], b[1], 0.02f, DH - 0.05f);
            float da = door[0], db = door[1], dy0 = 0.02f, dy1 = DH - 0.05f;
            Pb(kf, alu, da, da + 0.05f, dy0, dy1, plane - 0.02f, plane + 0.02f);
            Pb(kf, alu, db - 0.05f, db, dy0, dy1, plane - 0.02f, plane + 0.02f);
            Pb(kf, alu, da + 0.05f, db - 0.05f, dy1 - 0.06f, dy1, plane - 0.02f, plane + 0.02f);
            Pb(kf, alu, da + 0.05f, db - 0.05f, dy0, dy0 + 0.12f, plane - 0.02f, plane + 0.02f);
            GlassBox(da + 0.05f, db - 0.05f, dy0 + 0.12f, dy1 - 0.06f);
            // lever handle on the room side (right partition: -x, back partition: +z)
            float side = alongZ ? -1f : 1f;
            float p0 = plane + side * 0.02f, p1 = plane + side * 0.05f;
            float toward = Mathf.Sign((da + db) / 2 - handleS);
            Pb(kf, chrome, handleS - 0.008f, handleS + 0.008f, 0.992f, 1.008f, p0, p1);
            Pb(kf, chrome, handleS, handleS + toward * 0.13f, 0.992f, 1.008f, p1, p1 + side * 0.016f);
            Part(name, kf, parent, true, false);
            GlassPart(name + "Glass", kg, parent, cols);
        }

        static void BuildPartitions(Transform room)
        {
            var holder = Child("Partitions", room);
            float Xp = X1 + 0.06f, Zp = Z0 - 0.06f;
            Partition(holder.transform, "PartitionRight", true, Xp, Z0, -0.60f,
                new[] { new[] { -0.65f, -0.60f }, new[] { -2.155f, -2.105f }, new[] { -3.155f, -3.105f }, new[] { Z0, Z0 + 0.05f } },
                new[] { new[] { -2.105f, -0.65f }, new[] { Z0 + 0.05f, -3.155f } },
                new[] { -3.105f, -2.155f }, -2.22f);
            Partition(holder.transform, "PartitionBack", false, Zp, -0.42f, X1,
                new[] { new[] { -0.42f, -0.37f }, new[] { 0.075f, 0.125f }, new[] { 1.015f, 1.065f }, new[] { 1.995f, 2.045f }, new[] { X1 - 0.05f, X1 } },
                new[] { new[] { -0.37f, 0.075f }, new[] { 1.065f, 1.995f }, new[] { 2.045f, X1 - 0.05f } },
                new[] { 0.125f, 1.015f }, 0.95f);
        }

        // ------------------------------------------------------------------ curtains

        static void BuildCurtains(Transform room)
        {
            var k = new MeshKit(); var alu = MatKit.Aluminium();
            B(k, alu, X1 - 0.07f, X1 - 0.05f, 2.02f, 2.04f, Z0, -0.60f);
            B(k, alu, -0.42f, X1, 2.02f, 2.04f, Z0 + 0.05f, Z0 + 0.07f);
            foreach (var c in new[] { (-0.63f, 0.35f), (-3.42f, 0.34f) })
            {
                k.Xf = TRS(new Vector3(X1 - 0.08f, 0.03f, c.Item1), new Vector3(0, 90, 0));
                FurnitureKit.Curtain(k, c.Item2, 2.0f, 4, 0.045f);
            }
            foreach (var c in new[] { (1.55f, 0.40f), (-0.40f, 0.32f), (2.12f, 0.36f) })
            {
                k.Xf = Matrix4x4.Translate(new Vector3(c.Item1, 0.03f, Z0 + 0.08f));
                FurnitureKit.Curtain(k, c.Item2, 2.0f, 4, 0.045f);
            }
            k.Xf = Matrix4x4.identity;
            Part("Curtains", k, room, true, false);
        }

        // ------------------------------------------------------------------ ceiling fixtures

        static void BuildCeilingFixtures(Transform room)
        {
            var k = new MeshKit();
            var wp = MatKit.WhitePlastic(); var lp = MatKit.LightPanel(); var gp = MatKit.GreyPlastic(); var alu = MatKit.Aluminium();
            foreach (float x in new[] { 1.47f, -1.53f })
                foreach (float z in new[] { 3.33f, 1.43f, -0.65f, -2.75f })
                {
                    k.Box(wp, new Vector3(x, H - 0.012f, z), new Vector3(0.50f, 0.024f, 0.50f));
                    k.Box(lp, new Vector3(x, H - 0.026f, z), new Vector3(0.44f, 0.006f, 0.44f));
                }
            foreach (float cz in new[] { 3.57f, -0.56f })
            {
                float cx = 0;
                k.RoundedBox(wp, new Vector3(cx, H - 0.02f, cz), new Vector3(0.84f, 0.04f, 0.84f), 0.01f);
                k.Box(gp, new Vector3(cx, H - 0.041f, cz), new Vector3(0.48f, 0.003f, 0.48f));
                for (int i = 0; i < 9; i++)
                {
                    float dz = -0.216f + i * 0.054f;
                    k.Box(wp, new Vector3(cx, H - 0.0445f, cz + dz), new Vector3(0.48f, 0.004f, 0.012f));
                }
                foreach (float s in new[] { -0.32f, 0.32f })
                {
                    k.Box(gp, new Vector3(cx + s, H - 0.043f, cz), new Vector3(0.05f, 0.004f, 0.56f));
                    k.Box(gp, new Vector3(cx, H - 0.043f, cz + s), new Vector3(0.56f, 0.004f, 0.05f));
                }
            }
            var hatches = new[] { (0f, 1.13f, 0.62f), (0.02f, -2.76f, 0.70f), (0.75f, -1.40f, 0.45f), (-1.95f, 0.75f, 0.45f), (-2.0f, -3.40f, 0.45f) };
            foreach (var h in hatches)
            {
                float hs = h.Item3 / 2, t = 0.012f, y0 = H - 0.004f;
                B(k, alu, h.Item1 - hs, h.Item1 + hs, y0, H, h.Item2 - hs, h.Item2 - hs + t);
                B(k, alu, h.Item1 - hs, h.Item1 + hs, y0, H, h.Item2 + hs - t, h.Item2 + hs);
                B(k, alu, h.Item1 - hs, h.Item1 - hs + t, y0, H, h.Item2 - hs + t, h.Item2 + hs - t);
                B(k, alu, h.Item1 + hs - t, h.Item1 + hs, y0, H, h.Item2 - hs + t, h.Item2 + hs - t);
            }
            foreach (float z in new[] { 2.29f, 0.40f, -1.68f })
                k.Cylinder(wp, new Vector3(0, H - 0.03f, z), new Vector3(0, H, z), 0.05f, -1, 20, true, false);
            k.Cylinder(wp, new Vector3(0.62f, H - 0.02f, 0.39f), new Vector3(0.62f, H, 0.39f), 0.10f, -1, 24, true, false);
            k.Cylinder(gp, new Vector3(0.62f, H - 0.022f, 0.39f), new Vector3(0.62f, H - 0.02f, 0.39f), 0.085f, -1, 24);
            Part("CeilingFixtures", k, room, true, false);
        }

        // ------------------------------------------------------------------ furniture

        static GameObject MakePrefab(Func<GameObject> make, ReceiveGI gi)
        {
            var go = make();
            go.GetComponent<MeshRenderer>().receiveGI = gi;
            return FurnitureKit.SavePrefab(go);
        }

        static void BuildFurniture(Transform parent)
        {
            var chairP = MakePrefab(FurnitureKit.Chair, ReceiveGI.LightProbes);
            var t1713 = MakePrefab(() => FurnitureKit.Table("Table_1713", 1.713f, 0.50f), ReceiveGI.Lightmaps);
            var t1435 = MakePrefab(() => FurnitureKit.Table("Table_1435", 1.435f, 0.50f), ReceiveGI.Lightmaps);
            var tvP = MakePrefab(FurnitureKit.TvStand, ReceiveGI.LightProbes);
            var sideP = MakePrefab(FurnitureKit.SideTable, ReceiveGI.LightProbes);

            Func<GameObject, string, Vector3, float, GameObject> Place = (prefab, name, pos, yaw) =>
            {
                var g = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
                g.name = name; g.transform.SetParent(parent, false);
                g.transform.SetPositionAndRotation(pos, Quaternion.Euler(0, yaw, 0));
                GameObjectUtility.SetStaticEditorFlags(g, prefab == chairP ? ChairFlags : StaticFlags);
                return g;
            };
            float[] tz = { -1.213f, 0.500f, 2.213f };
            for (int i = 0; i < 3; i++) Place(t1713, "TableL" + i, new Vector3(-1.205f, 0, tz[i]), 90);
            for (int i = 0; i < 3; i++) Place(t1713, "TableR" + i, new Vector3(1.155f, 0, tz[i]), -90);
            Place(t1435, "TableEnd0", new Vector3(-0.7375f, 0, -2.32f), 0);
            Place(t1435, "TableEnd1", new Vector3(0.6975f, 0, -2.32f), 0);

            var rng = new System.Random(42);
            int ci = 0;
            Action<float, float, float> Chair = (x, z, yaw) =>
            {
                float j = (float)(rng.NextDouble() * 2 - 1) * 8f;
                Place(chairP, "Chair" + (ci++), new Vector3(x, 0, z), yaw + j);
            };
            foreach (float z in new[] { 2.45f, 1.60f, 0.68f, 0.05f, -0.83f, -1.78f }) Chair(-1.72f, z, 90);
            foreach (float z in new[] { 2.70f, 1.65f, -0.95f }) Chair(1.67f, z, -90);
            foreach (float x in new[] { -1.0f, -0.4f, 0.35f, 1.0f }) Chair(x, -2.85f, 0);
            foreach (float x in new[] { -1.92f, -1.27f, -0.76f }) Chair(x, -3.42f, 0);
            Chair(-2.20f, 3.50f, 90); Chair(-2.20f, 4.15f, 100); Chair(2.20f, 3.70f, -90);

            Place(tvP, "TvStand", new Vector3(0.05f, 0, 4.05f), 180);
            Place(sideP, "SideTable", new Vector3(2.15f, 0, 4.20f), 180);
        }

        // ------------------------------------------------------------------ corridor

        static void BuildCorridor(Transform corr)
        {
            float xa0 = -1.2f, xa1 = X1 + WT + CW, za0 = Z0 - WT - CW, za1 = Z0 - WT;
            float xb0 = X1 + WT, xb1 = X1 + WT + CW, zb1 = 0.6f;

            var k = new MeshKit();
            var cg = MatKit.CarpetGreen();
            B(k, cg, xa0, xa1, -0.1f, 0f, za0, za1, Vector3.down);
            B(k, cg, xb0, xb1, -0.1f, 0f, za1, zb1, Vector3.down);
            Part("CorridorFloor", k, corr, true, true, true);

            k = new MeshKit(); var ct = MatKit.CeilingTile();
            B(k, ct, xa0, xa1, H, H + 0.1f, za0, za1);
            B(k, ct, xb0, xb1, H, H + 0.1f, za1, zb1);
            Part("CorridorCeiling", k, corr, true, true);

            k = new MeshKit(); var cw = MatKit.CorridorWall(); var bb = MatKit.Baseboard();
            float y0 = -0.1f, y1 = H + 0.1f;
            B(k, cw, -1.35f, xa1 + 0.15f, y0, y1, za0 - 0.15f, za0);
            B(k, cw, xa1, xa1 + 0.15f, y0, y1, za0, 0.75f);
            B(k, cw, -1.35f, -1.2f, y0, y1, za0, za1);
            B(k, cw, xb0, xb1, y0, y1, 0.6f, 0.75f);
            const float bh = 0.06f, bt = 0.012f;
            B(k, bb, xa0, xa1, 0, bh, za0, za0 + bt);
            B(k, bb, xa1 - bt, xa1, 0, bh, za0, zb1);
            B(k, bb, xa0, xa0 + bt, 0, bh, za0, za1);
            B(k, bb, xb0, xb1, 0, bh, zb1 - bt, zb1);
            Part("CorridorWalls", k, corr, true, true, true);

            k = new MeshKit(); var dw = MatKit.DoorWood(); var alu = MatKit.Aluminium(); var chrome = MatKit.Chrome();
            Action<bool, float, float, float> Door = (alongX, plane, dir, c) =>
            {
                float w = 0.9f, h = 2.0f, f = 0.04f;
                float s0 = c - w / 2, s1 = c + w / 2;
                // box with offsets pa..pb measured from the wall plane toward the corridor
                Action<Material, float, float, float, float, float, float> Bx = (m, sa, sb, ya, yb, pa, pb) =>
                {
                    float p0 = plane + dir * pa, p1 = plane + dir * pb;
                    float lo = Mathf.Min(p0, p1), hi = Mathf.Max(p0, p1);
                    if (alongX) B(k, m, sa, sb, ya, yb, lo, hi); else B(k, m, lo, hi, ya, yb, sa, sb);
                };
                Bx(dw, s0, s1, 0f, h, 0f, 0.02f);
                Bx(alu, s0 - f, s0, 0f, h + f, 0f, 0.03f);
                Bx(alu, s1, s1 + f, 0f, h + f, 0f, 0.03f);
                Bx(alu, s0, s1, h, h + f, 0f, 0.03f);
                Bx(chrome, s1 - 0.12f, s1 - 0.10f, 0.95f, 1.05f, 0.02f, 0.045f);
            };
            Door(true, za0, 1f, 0.4f);
            Door(true, za0, 1f, 2.9f);
            Door(false, xa1, -1f, -1.8f);
            Part("CorridorDoors", k, corr, true, false);

            k = new MeshKit(); var cl = MatKit.CorridorLight();
            var lp = new[] { new Vector3(0.6f, 0, (za0 + za1) / 2), new Vector3((xb0 + xb1) / 2, 0, (za0 + za1) / 2), new Vector3((xb0 + xb1) / 2, 0, -0.8f) };
            foreach (var p in lp) k.Box(cl, new Vector3(p.x, H - 0.005f, p.z), new Vector3(0.44f, 0.01f, 0.44f));
            Part("CorridorLightPanels", k, corr, true, false);
            corridorLights = lp;
        }

        // ------------------------------------------------------------------ outside

        static void BuildOutside(Transform outside)
        {
            var k = new MeshKit();
            k.Box(MatKit.Ground(), new Vector3(-300, -30.5f, 0), new Vector3(600, 1, 1200), Vector3.down);
            var g = FurnitureKit.MakeObject("OutsideGround", k, false);
            g.transform.SetParent(outside, false);
            SetOutside(g);

            k = new MeshKit();
            var rng = new System.Random(7);
            for (int i = 0; i < 45; i++)
            {
                float x = Mathf.Lerp(-420, -70, (float)rng.NextDouble());
                float z = Mathf.Lerp(-350, 350, (float)rng.NextDouble());
                float w = Mathf.Lerp(15, 45, (float)rng.NextDouble());
                float d = Mathf.Lerp(15, 45, (float)rng.NextDouble());
                float h = Mathf.Lerp(15, 95, (float)rng.NextDouble());
                k.Box(MatKit.Building(i % 6), new Vector3(x, -30 + h / 2, z), new Vector3(w, h, d), Vector3.down);
            }
            var b = FurnitureKit.MakeObject("OutsideBuildings", k, false);
            b.transform.SetParent(outside, false);
            SetOutside(b);
        }

        static void SetOutside(GameObject go)
        {
            var mr = go.GetComponent<MeshRenderer>();
            mr.lightProbeUsage = LightProbeUsage.Off; mr.shadowCastingMode = ShadowCastingMode.Off; mr.receiveShadows = false;
            mr.reflectionProbeUsage = ReflectionProbeUsage.Off;
        }

        // ------------------------------------------------------------------ lighting

        static void BuildLighting(Transform lighting)
        {
            var sunGo = Child("Sun", lighting);
            var sun = sunGo.AddComponent<Light>();
            sun.type = LightType.Directional; sun.lightmapBakeType = LightmapBakeType.Mixed;
            sun.intensity = 1.3f; sun.color = new Color(1f, 0.95f, 0.88f); sun.shadows = LightShadows.Soft;
            sunGo.transform.rotation = Quaternion.Euler(30, 75, 0);
            RenderSettings.sun = sun;

            foreach (float x in new[] { 1.47f, -1.53f })
                foreach (float z in new[] { 3.33f, 1.43f, -0.65f, -2.75f })
                    AreaLight("PanelLight", lighting, new Vector3(x, H - 0.03f, z), 28f);
            foreach (var p in corridorLights)
                AreaLight("CorridorPanelLight", lighting, new Vector3(p.x, H - 0.03f, p.z), 7f);

            Directory.CreateDirectory(MatKit.Root + "/Materials");
            var sky = new Material(Shader.Find("Skybox/Procedural")) { name = "Sky" };
            sky.SetFloat("_Exposure", 0.75f);              // keep the view outside from blowing out to pure white
            sky.SetFloat("_AtmosphereThickness", 0.9f);
            AssetDatabase.DeleteAsset(MatKit.Root + "/Materials/Sky.mat");
            AssetDatabase.CreateAsset(sky, MatKit.Root + "/Materials/Sky.mat");
            RenderSettings.skybox = sky;
            RenderSettings.ambientMode = AmbientMode.Skybox;
            RenderSettings.ambientIntensity = 1f;
            RenderSettings.defaultReflectionMode = DefaultReflectionMode.Skybox;

            var rpGo = Child("ReflectionProbe", lighting);
            rpGo.transform.position = new Vector3((X0 + X1) / 2, 1.39f, (Z0 + Z1) / 2);
            var rp = rpGo.AddComponent<ReflectionProbe>();
            rp.mode = ReflectionProbeMode.Baked; rp.boxProjection = true;
            rp.size = new Vector3(5.2f, 2.78f, 8.23f); rp.center = Vector3.zero; rp.resolution = 256;
            GameObjectUtility.SetStaticEditorFlags(rpGo, StaticEditorFlags.ReflectionProbeStatic);

            var pts = new List<Vector3>();
            foreach (float y in new[] { 0.25f, 0.9f, 1.6f, 2.5f })
                for (int i = 0; i < 8; i++)
                    for (int j = 0; j < 11; j++)
                        pts.Add(new Vector3(Mathf.Lerp(X0 + 0.3f, X1 - 0.3f, i / 7f), y, Mathf.Lerp(Z0 + 0.3f, Z1 - 0.3f, j / 10f)));
            foreach (float y in new[] { 0.9f, 2.0f })
            {
                for (float x = -0.9f; x <= 4.5f; x += 0.9f) foreach (float z in new[] { -5.5f, -4.4f }) pts.Add(new Vector3(x, y, z));
                foreach (float x in new[] { 3.2f, 4.2f }) for (float z = -3.0f; z <= 0.2f; z += 1.0f) pts.Add(new Vector3(x, y, z));
            }
            var lpg = Child("LightProbes", lighting).AddComponent<LightProbeGroup>();
            lpg.probePositions = pts.ToArray();

            string vp = MatKit.Root + "/RebuiltVolume.asset";
            AssetDatabase.DeleteAsset(vp);
            var profile = ScriptableObject.CreateInstance<VolumeProfile>();
            var tm = profile.Add<Tonemapping>(true); tm.mode.Override(TonemappingMode.ACES);
            var bl = profile.Add<Bloom>(true); bl.threshold.Override(0.95f); bl.intensity.Override(0.25f); bl.scatter.Override(0.6f);
            var ca = profile.Add<ColorAdjustments>(true); ca.postExposure.Override(0f); ca.contrast.Override(5f);
            var vg = profile.Add<Vignette>(true); vg.intensity.Override(0.18f);
            AssetDatabase.CreateAsset(profile, vp);
            foreach (var c in profile.components) AssetDatabase.AddObjectToAsset(c, profile);
            AssetDatabase.SaveAssets();
            var vol = Child("GlobalVolume", lighting).AddComponent<Volume>();
            vol.isGlobal = true; vol.sharedProfile = profile; vol.weight = 1f;
        }

        static void AreaLight(string name, Transform parent, Vector3 pos, float intensity)
        {
            var go = Child(name, parent);
            go.transform.SetPositionAndRotation(pos, Quaternion.Euler(90, 0, 0));
            var l = go.AddComponent<Light>();
            l.type = LightType.Rectangle; l.areaSize = new Vector2(0.44f, 0.44f);
            l.lightmapBakeType = LightmapBakeType.Baked;
            l.intensity = intensity; l.color = new Color(1f, 0.98f, 0.95f); l.range = 8f;
        }

        // ------------------------------------------------------------------ player

        static GameObject BuildPlayer()
        {
            var p = new GameObject("Player");
            var cc = p.AddComponent<CharacterController>();
            cc.height = 1.7f; cc.radius = 0.20f; cc.center = new Vector3(0, 0.85f, 0);
            cc.stepOffset = 0.3f; cc.slopeLimit = 50f; cc.skinWidth = 0.03f;
            var fpc = p.AddComponent<FirstPersonController>();
            p.AddComponent<PlayerPusher>();
            p.layer = FurnitureKit.PlayerLayer;
            var pz = new GameObject("PushZone") { layer = FurnitureKit.PushZoneLayer };
            pz.transform.SetParent(p.transform, false);
            var pzc = pz.AddComponent<CapsuleCollider>(); pzc.isTrigger = true; pzc.radius = cc.radius + 0.12f; pzc.height = 1.0f; pzc.center = new Vector3(0, 0.5f, 0); pzc.direction = 1;
            pz.AddComponent<PushZone>();
            var camGo = new GameObject("Main Camera") { tag = "MainCamera" };
            camGo.transform.SetParent(p.transform, false);
            camGo.transform.localPosition = new Vector3(0, 1.6f, 0);
            var cam = camGo.AddComponent<Camera>();
            cam.fieldOfView = 70; cam.nearClipPlane = 0.03f; cam.farClipPlane = 1500f; cam.allowHDR = true;
            camGo.AddComponent<AudioListener>();
            var ad = cam.GetUniversalAdditionalCameraData();
            ad.renderPostProcessing = true;
            ad.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
            fpc.cameraPivot = camGo.transform;
            return p;
        }

        static Vector3 FindSpawn(Vector3 start)
        {
            for (float r = 0; r < 8f; r += 0.2f)
            {
                int n = r < 0.01f ? 1 : Mathf.Max(6, Mathf.RoundToInt(2 * Mathf.PI * r / 0.2f));
                for (int i = 0; i < n; i++)
                {
                    float a = i * Mathf.PI * 2 / n;
                    var p = start + new Vector3(Mathf.Cos(a) * r, 0, Mathf.Sin(a) * r);
                    if (!Physics.Raycast(p + Vector3.up * 2.4f, Vector3.down, out var hit, 5f, ~0, QueryTriggerInteraction.Ignore)) continue;
                    if (Mathf.Abs(hit.point.y) > 0.15f) continue;
                    p.y = 0;
                    if (Physics.CheckCapsule(p + Vector3.up * 0.45f, p + Vector3.up * 1.6f, 0.3f, ~0, QueryTriggerInteraction.Ignore)) continue;
                    return p;
                }
            }
            Log("WARNING: no free spawn found, using start point.");
            return start;
        }

        // ================================================================== bake

        [MenuItem("Collab Room/Rebuilt/3 Bake Lighting")]
        public static void Bake()
        {
            var scene = EditorSceneManager.OpenScene(ScenePath, OpenSceneMode.Single);
            var ls = AssetDatabase.LoadAssetAtPath<LightingSettings>(LightingPath);
            if (ls == null)
            {
                ls = new LightingSettings { name = "RebuiltLighting" };
                AssetDatabase.CreateAsset(ls, LightingPath);
            }
            ls.bakedGI = true; ls.realtimeGI = false;
            ls.lightmapper = LightingSettings.Lightmapper.ProgressiveGPU;
            ls.lightmapResolution = 28f; ls.lightmapPadding = 2; ls.lightmapMaxSize = 2048;
            ls.directSampleCount = 64; ls.indirectSampleCount = 512; ls.environmentSampleCount = 256;
            ls.maxBounces = 3;
            ls.filteringMode = LightingSettings.FilterMode.Auto;
            ls.ao = true; ls.aoMaxDistance = 0.3f;
            ls.indirectScale = 1.5f;                       // brighter bounce light -> ceiling/upper walls less murky
            ls.albedoBoost = 1.2f;
            ls.mixedBakeMode = MixedLightingMode.IndirectOnly;
            ls.directionalityMode = LightmapsMode.CombinedDirectional;
            EditorUtility.SetDirty(ls);
            AssetDatabase.SaveAssets();
            Lightmapping.lightingSettings = ls;
            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene);

            var ctrl = UnityEngine.Object.FindFirstObjectByType<RoomLightingController>(FindObjectsInactive.Include);
            if (ctrl == null) throw new Exception("RoomLightingController missing in scene");
            var panelMat = ctrl.panelMaterial;
            Color origEmission = panelMat.GetColor("_EmissionColor");
            var panelLights = UnityEngine.Object.FindObjectsByType<Light>(FindObjectsInactive.Include, FindObjectsSortMode.None)
                .Where(l => l.gameObject.name == "PanelLight").Select(l => l.gameObject).ToArray();
            Log($"Room panel lights found: {panelLights.Length}");

            string statesRoot = MatKit.Root + "/LightingStates";
            AssetDatabase.DeleteAsset(statesRoot);
            Directory.CreateDirectory(statesRoot);
            AssetDatabase.Refresh();

            // a) OFF: room panel lights + panel emission off (sun and corridor lights stay)
            foreach (var g in panelLights) g.SetActive(false);
            panelMat.SetColor("_EmissionColor", Color.black); EditorUtility.SetDirty(panelMat);
            Log("Bake OFF started (" + ls.lightmapper + ")");
            var sw = Stopwatch.StartNew();
            bool ok = Lightmapping.Bake();
            sw.Stop();
            Log($"Bake OFF finished ok={ok} in {sw.Elapsed.TotalSeconds:F1}s, lightmaps: {LightmapSettings.lightmaps.Length}");
            var offState = CaptureState(statesRoot + "/Off", ctrl.reflectionProbe);

            // b) ON: everything back
            foreach (var g in panelLights) g.SetActive(true);
            panelMat.SetColor("_EmissionColor", origEmission); EditorUtility.SetDirty(panelMat);
            AssetDatabase.SaveAssets();
            Log("Bake ON started");
            sw.Restart();
            ok = Lightmapping.Bake();
            sw.Stop();
            Log($"Bake ON finished ok={ok} in {sw.Elapsed.TotalSeconds:F1}s, lightmaps: {LightmapSettings.lightmaps.Length}");
            var onState = CaptureState(statesRoot + "/On", ctrl.reflectionProbe);

            int diff = 0;
            var offMap = offState.renderers.ToDictionary(r => r.renderer, r => r);
            foreach (var r in onState.renderers)
            {
                if (!offMap.TryGetValue(r.renderer, out var o) || o.lightmapIndex != r.lightmapIndex || o.scaleOffset != r.scaleOffset) diff++;
            }
            diff += offState.renderers.Count(r => !onState.renderers.Any(x => x.renderer == r.renderer));
            Log($"Captured: lightmaps ON={onState.lightmapColor.Length} OFF={offState.lightmapColor.Length}, probes ON={onState.probeSH.Length / 27} OFF={offState.probeSH.Length / 27}, " +
                $"renderers ON={onState.renderers.Length} OFF={offState.renderers.Length}, renderers with differing lightmapIndex/scaleOffset: {diff}");

            ctrl.on = onState; ctrl.off = offState; ctrl.lightsOn = true;
            EditorUtility.SetDirty(ctrl);
            EditorSceneManager.MarkSceneDirty(scene);
            EditorSceneManager.SaveScene(scene);
            AssetDatabase.SaveAssets();
        }

        /// <summary>Copies the current bake result (lightmaps, reflection cubemap) into dir and records probes + renderer assignments.</summary>
        static LightingState CaptureState(string dir, ReflectionProbe probe)
        {
            Directory.CreateDirectory(dir);
            AssetDatabase.Refresh();
            var st = new LightingState();
            var lms = LightmapSettings.lightmaps;
            st.lightmapColor = new Texture2D[lms.Length];
            st.lightmapDir = new Texture2D[lms.Length];
            for (int i = 0; i < lms.Length; i++)
            {
                st.lightmapColor[i] = CopyTex(lms[i].lightmapColor, dir, $"Lightmap-{i}_color");
                st.lightmapDir[i] = CopyTex(lms[i].lightmapDir, dir, $"Lightmap-{i}_dir");
            }
            st.reflection = probe != null ? CopyTex(probe.bakedTexture, dir, "Reflection") : null;
            if (st.reflection == null) Log("WARNING: no baked reflection texture for " + dir);

            var lp = LightmapSettings.lightProbes;
            if (lp != null)
            {
                var sh = lp.bakedProbes;
                st.probeSH = new float[sh.Length * 27];
                for (int p = 0; p < sh.Length; p++)
                    for (int rgb = 0; rgb < 3; rgb++)
                        for (int c = 0; c < 9; c++)
                            st.probeSH[p * 27 + rgb * 9 + c] = sh[p][rgb, c];
            }
            else { st.probeSH = new float[0]; Log("WARNING: no light probe data for " + dir); }

            var list = new List<RendererLightmap>();
            foreach (var mr in UnityEngine.Object.FindObjectsByType<MeshRenderer>(FindObjectsInactive.Include, FindObjectsSortMode.None))
                if (mr.lightmapIndex >= 0 && mr.lightmapIndex < 0xFFFE)
                    list.Add(new RendererLightmap { renderer = mr, lightmapIndex = mr.lightmapIndex, scaleOffset = mr.lightmapScaleOffset });
            st.renderers = list.ToArray();
            return st;
        }

        static T CopyTex<T>(T src, string dir, string name) where T : Texture
        {
            if (src == null) return null;
            string sp = AssetDatabase.GetAssetPath(src);
            if (string.IsNullOrEmpty(sp)) { Log("WARNING: texture has no asset path: " + src.name); return null; }
            string dp = $"{dir}/{name}{Path.GetExtension(sp)}";
            AssetDatabase.DeleteAsset(dp);
            if (!AssetDatabase.CopyAsset(sp, dp)) { Log("WARNING: copy failed " + sp + " -> " + dp); return null; }
            AssetDatabase.ImportAsset(dp, ImportAssetOptions.ForceSynchronousImport);
            // make sure the copy keeps the source's importer type (CopyAsset normally preserves settings)
            if (AssetImporter.GetAtPath(sp) is TextureImporter si && AssetImporter.GetAtPath(dp) is TextureImporter di && di.textureType != si.textureType)
            {
                di.textureType = si.textureType; di.SaveAndReimport();
            }
            return AssetDatabase.LoadAssetAtPath<T>(dp);
        }

        // ================================================================== previews

        [MenuItem("Collab Room/Rebuilt/4 Render Previews")]
        public static void RenderPreviews()
        {
            EditorSettings.asyncShaderCompilation = false;
            EditorSceneManager.OpenScene(ScenePath, OpenSceneMode.Single);
            string dir = Path.Combine(Directory.GetParent(Application.dataPath).FullName, "Previews");
            Directory.CreateDirectory(dir);

            var player = GameObject.Find("Player");
            var pcam = player.GetComponentInChildren<Camera>();
            var camGo = new GameObject("PreviewCam");
            var cam = camGo.AddComponent<Camera>();
            cam.CopyFrom(pcam);
            cam.tag = "Untagged";
            var ad = cam.GetUniversalAdditionalCameraData();
            ad.renderPostProcessing = true;
            ad.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
            pcam.gameObject.SetActive(false);

            Shot(cam, dir, "rebuilt_1_spawn.png", new Vector3(0.16f, 1.6f, -1.68f), Quaternion.Euler(5, -5.3f, 0), 75);
            Shot(cam, dir, "rebuilt_2_back.png", new Vector3(0.16f, 1.6f, -1.68f), Quaternion.Euler(5, 174.7f, 0), 75);
            Shot(cam, dir, "rebuilt_3_entrance.png", player.transform.position + Vector3.up * 1.6f, Quaternion.Euler(5, player.transform.eulerAngles.y, 0), 70);
            Shot(cam, dir, "rebuilt_4_windows.png", new Vector3(1.4f, 1.5f, 0.6f), Quaternion.Euler(5, -100, 0), 75);

            var ctrl = UnityEngine.Object.FindFirstObjectByType<RoomLightingController>(FindObjectsInactive.Include);
            if (ctrl != null)
            {
                var panelMat = ctrl.panelMaterial;
                Color origEmission = panelMat.GetColor("_EmissionColor");
                ctrl.ApplyInEditor(false);
                Shot(cam, dir, "rebuilt_6_lights_off.png", new Vector3(0.16f, 1.6f, -1.68f), Quaternion.Euler(5, -5.3f, 0), 75);
                ctrl.ApplyInEditor(true);
                panelMat.SetColor("_EmissionColor", origEmission);
                var sp = new Vector3(X1 - 0.04f, 0.95f, -0.42f);
                var cp = new Vector3(X1 - 0.55f, 1.15f, -0.42f);
                Shot(cam, dir, "rebuilt_7_switch.png", cp, Quaternion.LookRotation(sp - cp), 45);
            }
            else Log("WARNING: no RoomLightingController; skipping shots 6/7");

            foreach (var t in UnityEngine.Object.FindObjectsByType<Transform>(FindObjectsInactive.Include, FindObjectsSortMode.None))
                if (t.name == "Ceiling" || t.name == "CeilingFixtures" || t.name == "CorridorCeiling") t.gameObject.SetActive(false);
            var pos = new Vector3(0, 10, -7.5f);
            Shot(cam, dir, "rebuilt_5_overhead.png", pos, Quaternion.LookRotation(Vector3.zero - pos), 60);

            UnityEngine.Object.DestroyImmediate(camGo);
            Log("Previews written to " + dir + " (scene not saved)");
        }

        static void Shot(Camera cam, string dir, string file, Vector3 pos, Quaternion rot, float fov)
        {
            cam.transform.SetPositionAndRotation(pos, rot);
            cam.fieldOfView = fov;
            var rt = new RenderTexture(1280, 720, 24, RenderTextureFormat.ARGB32);
            cam.targetTexture = rt;
            cam.Render(); cam.Render();
            var prev = RenderTexture.active;
            RenderTexture.active = rt;
            var tex = new Texture2D(1280, 720, TextureFormat.RGB24, false);
            tex.ReadPixels(new Rect(0, 0, 1280, 720), 0, 0); tex.Apply();
            RenderTexture.active = prev;
            File.WriteAllBytes(Path.Combine(dir, file), tex.EncodeToPNG());
            cam.targetTexture = null;
            UnityEngine.Object.DestroyImmediate(rt); UnityEngine.Object.DestroyImmediate(tex);
            Log("Rendered " + file);
        }

        // ================================================================== all

        [MenuItem("Collab Room/Rebuilt/All")]
        public static void All()
        {
            SetupUrp(); Build(); Bake(); RenderPreviews();
        }
    }
}
