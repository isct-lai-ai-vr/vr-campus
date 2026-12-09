using System.IO;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;

namespace CollabRoom.EditorTools.Rebuild
{
    /// <summary>Procedural furniture modelled after the scanned collaboration room (dimensions in metres).</summary>
    public static class FurnitureKit
    {
        public const string MeshDir = MatKit.Root + "/Meshes";
        public const string PrefabDir = MatKit.Root + "/Prefabs";

        static Matrix4x4 T(Vector3 p, Vector3 euler) => Matrix4x4.TRS(p, Quaternion.Euler(euler), Vector3.one);
        static Matrix4x4 T(Vector3 p) => Matrix4x4.Translate(p);

        /// <summary>Turns a MeshKit into a GameObject with a saved mesh asset (with lightmap UVs).</summary>
        public static GameObject MakeObject(string name, MeshKit kit, bool lightmapUVs = true)
        {
            Directory.CreateDirectory(MeshDir);
            var mesh = kit.ToMesh(name, out var mats);
            if (lightmapUVs)
            {
                var up = new UnwrapParam(); UnwrapParam.SetDefaults(out up);
                Unwrapping.GenerateSecondaryUVSet(mesh, up);
            }
            string p = $"{MeshDir}/{name}.asset";
            AssetDatabase.DeleteAsset(p);
            AssetDatabase.CreateAsset(mesh, p);
            var go = new GameObject(name);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            go.AddComponent<MeshRenderer>().sharedMaterials = mats;
            return go;
        }

        public static GameObject SavePrefab(GameObject go)
        {
            Directory.CreateDirectory(PrefabDir);
            var prefab = PrefabUtility.SaveAsPrefabAsset(go, $"{PrefabDir}/{go.name}.prefab");
            Object.DestroyImmediate(go);
            return prefab;
        }

        // ------------------------------------------------------------------ office chair (seat faces local +Z)

        public const int PlayerLayer = 8, ChairsLayer = 9, PushZoneLayer = 10;

        /// <summary>Adds user layers Player(8), Chairs(9), PushZone(10) to TagManager if the slots are empty.</summary>
        public static void EnsureLayers()
        {
            var tm = new SerializedObject(AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/TagManager.asset")[0]);
            var layers = tm.FindProperty("layers");
            string[] names = { "Player", "Chairs", "PushZone" };
            for (int i = 0; i < 3; i++)
            {
                var sp = layers.GetArrayElementAtIndex(8 + i);
                if (string.IsNullOrEmpty(sp.stringValue)) sp.stringValue = names[i];
                else if (sp.stringValue != names[i]) Debug.LogError($"[Rebuild] layer slot {8 + i} already used by '{sp.stringValue}'");
            }
            tm.ApplyModifiedProperties();
            AssetDatabase.SaveAssets();
            Physics.IgnoreLayerCollision(PlayerLayer, ChairsLayer, true);
        }

        static PhysicsMaterial ChairCasterMaterial()
        {
            const string p = "Assets/CollabRoom/Rebuilt/Materials/ChairCasters.asset";
            var m = AssetDatabase.LoadAssetAtPath<PhysicsMaterial>(p);
            if (m == null)
            {
                Directory.CreateDirectory("Assets/CollabRoom/Rebuilt/Materials");
                m = new PhysicsMaterial("ChairCasters");
                AssetDatabase.CreateAsset(m, p);
            }
            m.dynamicFriction = 0.25f; m.staticFriction = 0.25f; m.frictionCombine = PhysicsMaterialCombine.Minimum;
            EditorUtility.SetDirty(m); AssetDatabase.SaveAssets();
            return m;
        }

        public static GameObject Chair()
        {
            var k = new MeshKit();
            var fab = MatKit.FabricBlue(); var blk = MatKit.BlackPlastic(); var chrome = MatKit.Chrome();
            for (int i = 0; i < 5; i++)
            {
                float a = i * 72f + 36f;
                k.Xf = T(new Vector3(0, 0.085f, 0), new Vector3(4f, a, 0));
                k.RoundedBox(blk, new Vector3(0, 0, 0.155f), new Vector3(0.042f, 0.032f, 0.30f), 0.01f, 2);
                k.Xf = T(Vector3.zero, new Vector3(0, a, 0));
                k.Box(blk, new Vector3(0, 0.058f, 0.29f), new Vector3(0.03f, 0.03f, 0.04f));
                k.Cylinder(blk, new Vector3(-0.018f, 0.028f, 0.30f), new Vector3(0.018f, 0.028f, 0.30f), 0.026f, -1, 14);
            }
            k.Xf = Matrix4x4.identity;
            k.Cylinder(blk, new Vector3(0, 0.06f, 0), new Vector3(0, 0.115f, 0), 0.05f, 0.04f, 18);
            k.Cylinder(blk, new Vector3(0, 0.11f, 0), new Vector3(0, 0.25f, 0), 0.031f, -1, 18);
            k.Cylinder(chrome, new Vector3(0, 0.25f, 0), new Vector3(0, 0.37f, 0), 0.022f, -1, 18);
            k.Box(blk, new Vector3(0, 0.375f, 0.01f), new Vector3(0.22f, 0.04f, 0.24f));
            k.RoundedBox(blk, new Vector3(0, 0.405f, 0.005f), new Vector3(0.46f, 0.022f, 0.44f), 0.01f, 2);
            k.RoundedBox(fab, new Vector3(0, 0.44f, 0.01f), new Vector3(0.47f, 0.06f, 0.46f), 0.028f, 3);
            // back support bar
            k.Xf = T(new Vector3(0, 0.40f, -0.21f), new Vector3(-12f, 0, 0));
            k.RoundedBox(blk, new Vector3(0, 0.12f, -0.02f), new Vector3(0.07f, 0.30f, 0.025f), 0.008f, 2);
            // backrest: fabric cushion + black shell
            k.Xf = T(new Vector3(0, 0.80f, -0.265f), new Vector3(-10f, 0, 0));
            k.RoundedBox(fab, Vector3.zero, new Vector3(0.44f, 0.40f, 0.055f), 0.026f, 3);
            k.RoundedBox(blk, new Vector3(0, 0, -0.03f), new Vector3(0.45f, 0.41f, 0.018f), 0.012f, 2);
            k.Xf = Matrix4x4.identity;
            var go = MakeObject("OfficeChair", k);
            // collider ≈ seat footprint (not the full 0.6 m caster star) so the walkways behind the chairs stay passable
            var bc = go.AddComponent<BoxCollider>(); bc.center = new Vector3(0, 0.5f, -0.02f); bc.size = new Vector3(0.46f, 1.0f, 0.46f);
            bc.sharedMaterial = ChairCasterMaterial();
            var rb = go.AddComponent<Rigidbody>();
            rb.mass = 12f; rb.linearDamping = 4f; rb.angularDamping = 6f;
            rb.interpolation = RigidbodyInterpolation.Interpolate;
            rb.collisionDetectionMode = CollisionDetectionMode.Discrete;
            rb.constraints = RigidbodyConstraints.FreezeRotationX | RigidbodyConstraints.FreezeRotationZ;
            rb.useGravity = true;
            go.layer = ChairsLayer;
            return go;
        }

        // ------------------------------------------------------------------ meeting table (long axis = local X, modesty panel at local +Z)

        public static GameObject Table(string name, float w, float d, float h = 0.70f)
        {
            var k = new MeshKit();
            var wood = MatKit.WoodTable(); var metal = MatKit.PaintedMetal(); var blk = MatKit.BlackPlastic();
            k.RoundedBox(wood, new Vector3(0, h - 0.0125f, 0), new Vector3(w, 0.025f, d), 0.004f, 2);
            foreach (float sx in new[] { -1f, 1f })
            {
                float x = sx * (w / 2 - 0.08f);
                k.Box(metal, new Vector3(x, (h - 0.025f + 0.03f) / 2f, 0), new Vector3(0.045f, h - 0.025f - 0.03f, 0.045f));
                k.RoundedBox(metal, new Vector3(x, 0.02f, 0), new Vector3(0.055f, 0.03f, d - 0.05f), 0.008f, 2);
                k.Box(metal, new Vector3(x, h - 0.04f, 0), new Vector3(0.04f, 0.025f, d - 0.08f));
                foreach (float sz in new[] { -1f, 1f })
                    k.Cylinder(blk, new Vector3(x, 0f, sz * (d / 2 - 0.05f)), new Vector3(x, 0.008f, sz * (d / 2 - 0.05f)), 0.018f, -1, 12);
            }
            k.Box(metal, new Vector3(0, h - 0.045f, -d / 2 + 0.06f), new Vector3(w - 0.2f, 0.03f, 0.02f));
            k.Box(metal, new Vector3(0, h - 0.025f - 0.15f, d / 2 - 0.035f), new Vector3(w - 0.22f, 0.27f, 0.012f));
            var go = MakeObject(name, k);
            var bc = go.AddComponent<BoxCollider>(); bc.center = new Vector3(0, h / 2, 0); bc.size = new Vector3(w, h, d);
            return go;
        }

        // ------------------------------------------------------------------ TV on a mobile stand (screen faces local +Z)

        public static GameObject TvStand()
        {
            var k = new MeshKit();
            var blk = MatKit.BlackPlastic(); var scr = MatKit.TvScreen(); var metal = MatKit.PaintedMetal(); var dark = MatKit.GreyPlastic();
            k.RoundedBox(blk, new Vector3(0, 1.43f, 0), new Vector3(1.50f, 0.865f, 0.045f), 0.006f, 2);
            k.Box(scr, new Vector3(0, 1.435f, 0.0226f), new Vector3(1.47f, 0.83f, 0.001f));
            k.Box(dark, new Vector3(0, 1.43f, -0.04f), new Vector3(0.8f, 0.42f, 0.03f));
            foreach (float sx in new[] { -0.34f, 0.34f })
            {
                k.Box(metal, new Vector3(sx, 0.86f, -0.07f), new Vector3(0.07f, 1.62f, 0.045f));
                k.RoundedBox(metal, new Vector3(sx, 0.07f, -0.07f), new Vector3(0.09f, 0.04f, 0.68f), 0.01f, 2);
                foreach (float sz in new[] { -0.36f, 0.22f })
                    k.Sphere(blk, new Vector3(sx, 0.03f, -0.07f + sz), 0.03f, 8);
            }
            k.Box(metal, new Vector3(0, 0.30f, -0.07f), new Vector3(0.64f, 0.05f, 0.04f));
            k.Box(dark, new Vector3(0, 0.60f, 0.0f), new Vector3(0.90f, 0.015f, 0.40f));
            k.Box(blk, new Vector3(-0.15f, 0.64f, 0.02f), new Vector3(0.30f, 0.06f, 0.24f));
            var go = MakeObject("TvStand", k);
            var bc = go.AddComponent<BoxCollider>(); bc.center = new Vector3(0, 0.93f, -0.05f); bc.size = new Vector3(1.5f, 1.86f, 0.7f);
            return go;
        }

        // ------------------------------------------------------------------ small side table with a cardboard box

        public static GameObject SideTable()
        {
            var k = new MeshKit();
            var wood = MatKit.WoodTable(); var metal = MatKit.PaintedMetal(); var box = MatKit.Cardboard();
            k.RoundedBox(wood, new Vector3(0, 0.65f, 0), new Vector3(0.55f, 0.02f, 0.42f), 0.004f, 2);
            foreach (float sx in new[] { -0.24f, 0.24f })
                foreach (float sz in new[] { -0.17f, 0.17f })
                    k.Cylinder(metal, new Vector3(sx, 0, sz), new Vector3(sx, 0.64f, sz), 0.014f, -1, 12);
            k.Box(box, new Vector3(0.05f, 0.785f, 0.02f), new Vector3(0.32f, 0.25f, 0.24f));
            var go = MakeObject("SideTable", k);
            var bc = go.AddComponent<BoxCollider>(); bc.center = new Vector3(0, 0.45f, 0); bc.size = new Vector3(0.55f, 0.9f, 0.42f);
            return go;
        }

        // ------------------------------------------------------------------ soft furnishings / window parts (added into an existing kit)

        /// <summary>Gathered curtain hanging in local XY plane from x=0..width, y=0..height, folds along local Z.</summary>
        public static void Curtain(MeshKit k, float width, float height, int folds, float depth)
        {
            var m = MatKit.CurtainFabric();
            int nu = folds * 8;
            k.Surface(m, nu, 1,
                (i, j) => new Vector3(i * width / nu, j * height, Mathf.Sin(i * Mathf.PI * 2f * folds / nu) * depth),
                (i, j) => new Vector2(i * width / nu * 1.6f, j * height), Vector3.forward, true);
        }

        /// <summary>Venetian blind in local XY: slats along X (width), top at topY down to bottomY.</summary>
        public static void Blind(MeshKit k, float width, float topY, float bottomY, float tiltDeg)
        {
            var m = MatKit.BlindSlat();
            Matrix4x4 baseXf = k.Xf;
            k.Box(m, new Vector3(0, topY - 0.02f, 0), new Vector3(width, 0.035f, 0.045f));
            const float pitch = 0.021f;
            for (float y = topY - 0.05f; y > bottomY + 0.015f; y -= pitch)
            {
                k.Xf = baseXf * Matrix4x4.TRS(new Vector3(0, y, 0), Quaternion.Euler(tiltDeg, 0, 0), Vector3.one);
                k.Box(m, Vector3.zero, new Vector3(width - 0.004f, 0.0022f, 0.025f));
            }
            k.Xf = baseXf;
            k.Box(m, new Vector3(0, bottomY + 0.006f, 0), new Vector3(width, 0.012f, 0.028f));
        }

        /// <summary>Blind pulled up: headrail + compressed slat stack.</summary>
        public static void BlindRaised(MeshKit k, float width, float topY, float stackHeight)
        {
            var m = MatKit.BlindSlat();
            k.Box(m, new Vector3(0, topY - 0.02f, 0), new Vector3(width, 0.035f, 0.045f));
            k.Box(m, new Vector3(0, topY - 0.04f - stackHeight / 2, 0), new Vector3(width - 0.004f, stackHeight, 0.026f));
        }
    }
}
