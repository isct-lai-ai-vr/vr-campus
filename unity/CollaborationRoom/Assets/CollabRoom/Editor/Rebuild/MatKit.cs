using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;

namespace CollabRoom.EditorTools.Rebuild
{
    /// <summary>Procedural, tileable textures and URP materials for the rebuilt room.</summary>
    public static class MatKit
    {
        public const string Root = "Assets/CollabRoom/Rebuilt";
        const string TexDir = Root + "/Textures";
        const string MatDir = Root + "/Materials";

        static readonly Dictionary<string, Material> cache = new Dictionary<string, Material>();

        // ------------------------------------------------------------------ noise

        static float Hash(int x, int y, int seed)
        {
            unchecked
            {
                uint h = (uint)(x * 374761393 + y * 668265263 + seed * 1442695041);
                h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16;
                return (h & 0xFFFFFF) / 16777215f;
            }
        }

        static int Wrap(int a, int p) => ((a % p) + p) % p;

        /// <summary>Tileable value noise; x,y in cell units, period in cells.</summary>
        static float Noise(float x, float y, int seed, int px, int py)
        {
            int x0 = Mathf.FloorToInt(x), y0 = Mathf.FloorToInt(y);
            float fx = x - x0, fy = y - y0;
            fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
            float a = Hash(Wrap(x0, px), Wrap(y0, py), seed), b = Hash(Wrap(x0 + 1, px), Wrap(y0, py), seed);
            float c = Hash(Wrap(x0, px), Wrap(y0 + 1, py), seed), d = Hash(Wrap(x0 + 1, px), Wrap(y0 + 1, py), seed);
            return Mathf.Lerp(Mathf.Lerp(a, b, fx), Mathf.Lerp(c, d, fx), fy);
        }

        /// <summary>Tileable fBm over the unit square (u,v in 0..1); baseX/baseY = cells of first octave.</summary>
        static float Fbm(float u, float v, int seed, int baseX, int baseY, int octaves)
        {
            float sum = 0, amp = 0.5f, norm = 0;
            for (int o = 0; o < octaves; o++)
            {
                int px = baseX << o, py = baseY << o;
                sum += amp * Noise(u * px, v * py, seed + o * 17, px, py);
                norm += amp; amp *= 0.5f;
            }
            return sum / norm;
        }

        // ------------------------------------------------------------------ texture generation

        delegate void Pixel(float u, float v, int x, int y, out Color albedo, out float height);

        static (Texture2D albedo, Texture2D normal) Make(string name, int size, Pixel f, float normalStrength)
        {
            Directory.CreateDirectory(TexDir);
            var col = new Color[size * size]; var hgt = new float[size * size];
            for (int y = 0; y < size; y++)
                for (int x = 0; x < size; x++)
                {
                    f((x + 0.5f) / size, (y + 0.5f) / size, x, y, out var c, out var h);
                    col[y * size + x] = c; hgt[y * size + x] = h;
                }
            string aPath = $"{TexDir}/{name}_albedo.png", nPath = null;
            Save(col, size, aPath);
            if (normalStrength > 0)
            {
                var nc = new Color[size * size];
                for (int y = 0; y < size; y++)
                    for (int x = 0; x < size; x++)
                    {
                        float dx = hgt[y * size + Wrap(x + 1, size)] - hgt[y * size + Wrap(x - 1, size)];
                        float dy = hgt[Wrap(y + 1, size) * size + x] - hgt[Wrap(y - 1, size) * size + x];
                        Vector3 n = new Vector3(-dx * normalStrength, -dy * normalStrength, 1f).normalized;
                        nc[y * size + x] = new Color(n.x * 0.5f + 0.5f, n.y * 0.5f + 0.5f, n.z * 0.5f + 0.5f, 1);
                    }
                nPath = $"{TexDir}/{name}_normal.png";
                Save(nc, size, nPath);
            }
            AssetDatabase.ImportAsset(aPath, ImportAssetOptions.ForceSynchronousImport);
            Configure(aPath, false);
            Texture2D nt = null;
            if (nPath != null)
            {
                AssetDatabase.ImportAsset(nPath, ImportAssetOptions.ForceSynchronousImport);
                Configure(nPath, true);
                nt = AssetDatabase.LoadAssetAtPath<Texture2D>(nPath);
            }
            return (AssetDatabase.LoadAssetAtPath<Texture2D>(aPath), nt);
        }

        static void Save(Color[] c, int size, string path)
        {
            var t = new Texture2D(size, size, TextureFormat.RGB24, false, false);
            t.SetPixels(c); t.Apply();
            File.WriteAllBytes(path, t.EncodeToPNG());
            UnityEngine.Object.DestroyImmediate(t);
        }

        static void Configure(string path, bool normal)
        {
            var ti = (TextureImporter)AssetImporter.GetAtPath(path);
            ti.textureType = normal ? TextureImporterType.NormalMap : TextureImporterType.Default;
            ti.sRGBTexture = !normal;
            ti.wrapMode = TextureWrapMode.Repeat;
            ti.mipmapEnabled = true;
            ti.anisoLevel = 8;
            ti.textureCompression = TextureImporterCompression.CompressedHQ;
            ti.SaveAndReimport();
        }

        static Color S(int r, int g, int b) => new Color(r / 255f, g / 255f, b / 255f);

        // ------------------------------------------------------------------ material factory

        static Material NewLit(string name)
        {
            var m = new Material(Shader.Find("Universal Render Pipeline/Lit")) { name = name };
            m.SetFloat("_EnvironmentReflections", 1f);
            m.SetFloat("_SpecularHighlights", 1f);
            return m;
        }

        static Material Store(string key, Material m)
        {
            Directory.CreateDirectory(MatDir);
            string p = $"{MatDir}/{key}.mat";
            AssetDatabase.DeleteAsset(p);
            AssetDatabase.CreateAsset(m, p);
            cache[key] = m;
            return m;
        }

        public static Material Lit(string key, Color color, float smooth, float metal = 0f)
        {
            if (cache.TryGetValue(key, out var c) && c != null) return c;
            var m = NewLit(key);
            m.SetColor("_BaseColor", color); m.SetFloat("_Smoothness", smooth); m.SetFloat("_Metallic", metal);
            return Store(key, m);
        }

        static Material Textured(string key, (Texture2D a, Texture2D n) tex, float metresPerTile, float smooth, float bump, Color tint)
        {
            var m = NewLit(key);
            m.SetTexture("_BaseMap", tex.a); m.SetColor("_BaseColor", tint);
            m.SetTextureScale("_BaseMap", Vector2.one / metresPerTile);
            if (tex.n != null) { m.SetTexture("_BumpMap", tex.n); m.SetFloat("_BumpScale", bump); m.EnableKeyword("_NORMALMAP"); }
            m.SetFloat("_Smoothness", smooth); m.SetFloat("_Metallic", 0f);
            return Store(key, m);
        }

        public static Material Emissive(string key, Color baseColor, Color emission, float intensity)
        {
            if (cache.TryGetValue(key, out var c) && c != null) return c;
            var m = NewLit(key);
            m.SetColor("_BaseColor", baseColor); m.SetFloat("_Smoothness", 0.3f);
            m.EnableKeyword("_EMISSION");
            m.SetColor("_EmissionColor", emission * intensity);
            m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.BakedEmissive;
            return Store(key, m);
        }

        public static Material Glass(string key, Color tint, float alpha)
        {
            if (cache.TryGetValue(key, out var c) && c != null) return c;
            var m = NewLit(key);
            m.SetColor("_BaseColor", new Color(tint.r, tint.g, tint.b, alpha));
            m.SetFloat("_Smoothness", 0.96f); m.SetFloat("_Metallic", 0f);
            // plain alpha blending (URP 17 Lit has no premultiply keyword; without it One/OneMinusSrcAlpha turns glass milky white)
            m.SetFloat("_Surface", 1f); m.SetFloat("_Blend", 0f); m.SetFloat("_BlendModePreserveSpecular", 0f);
            m.SetFloat("_Cull", 0f);
            m.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha); m.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_SrcBlendAlpha", (float)BlendMode.One); m.SetFloat("_DstBlendAlpha", (float)BlendMode.OneMinusSrcAlpha);
            m.SetFloat("_ZWrite", 0f);
            m.SetOverrideTag("RenderType", "Transparent");
            m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            m.renderQueue = (int)RenderQueue.Transparent;
            m.SetShaderPassEnabled("DepthOnly", false);
            m.SetShaderPassEnabled("ShadowCaster", false);
            return Store(key, m);
        }

        // ------------------------------------------------------------------ the room's materials

        public static Material Carpet() => Get("Carpet", () => Textured("Carpet", Make("carpet", 512, (float u, float v, int x, int y, out Color c, out float h) =>
        {
            float fiber = Hash(x, y, 11) - 0.5f;
            float loops = Mathf.Sin(u * Mathf.PI * 2 * 96) * Mathf.Sin(v * Mathf.PI * 2 * 96);
            float mott = Fbm(u, v, 3, 4, 4, 5) - 0.5f;
            float edge = Mathf.Min(Mathf.Min(u, 1 - u), Mathf.Min(v, 1 - v)) < 0.004f ? 0.9f : 1f;
            float k = (1f + fiber * 0.10f + loops * 0.03f + mott * 0.12f) * edge;
            c = S(200, 188, 142) * k; c.a = 1;
            h = fiber * 0.6f + loops * 0.4f + mott * 0.5f;
        }, 2.5f), 0.5f, 0.12f, 0.6f, Color.white));

        public static Material CarpetGreen() => Get("CarpetGreen", () => Textured("CarpetGreen", Make("carpet_green", 512, (float u, float v, int x, int y, out Color c, out float h) =>
        {
            bool alt = (u < 0.5f) ^ (v < 0.5f);
            float fiber = Hash(x, y, 21) - 0.5f;
            float mott = Fbm(u, v, 8, 4, 4, 5) - 0.5f;
            float edge = (Mathf.Abs(u - 0.5f) < 0.003f || Mathf.Abs(v - 0.5f) < 0.003f || u < 0.003f || v < 0.003f) ? 0.88f : 1f;
            Color baseC = alt ? S(116, 136, 104) : S(142, 156, 114);
            c = baseC * (1f + fiber * 0.12f + mott * 0.12f) * edge; c.a = 1;
            h = fiber + mott;
        }, 2.5f), 1.0f, 0.12f, 0.6f, Color.white));

        public static Material WallPaint() => Get("WallPaint", () => Textured("WallPaint", Make("wall_paint", 512, (float u, float v, int x, int y, out Color c, out float h) =>
        {
            float lo = Fbm(u, v, 5, 3, 3, 4) - 0.5f;
            float peel = Fbm(u, v, 6, 48, 48, 3) - 0.5f;
            c = S(236, 233, 224) * (1f + lo * 0.03f + peel * 0.02f); c.a = 1;
            h = peel;
        }, 1.2f), 1.0f, 0.18f, 0.35f, Color.white));

        public static Material CorridorWall() => Get("CorridorWall", () =>
        {
            var m = UnityEngine.Object.Instantiate(WallPaint()); m.SetColor("_BaseColor", S(226, 224, 214)); m.name = "CorridorWall";
            return Store("CorridorWall", m);
        });

        public static Material CeilingTile() => Get("CeilingTile", () => Textured("CeilingTile", Make("ceiling_tile", 512, (float u, float v, int x, int y, out Color c, out float h) =>
        {
            // 0.6 m texture = two 0.3 x 0.6 rock-wool boards with worm-hole pattern
            float seam = (u < 0.004f || Mathf.Abs(u - 0.5f) < 0.004f || v < 0.004f) ? 1f : 0f;
            float worm = 0f;
            float w1 = Fbm(u, v, 31, 24, 24, 2), w2 = Fbm(u, v, 37, 24, 24, 2);
            if (Mathf.Abs(w1 - 0.5f) < 0.018f && w2 > 0.55f) worm = 1f;           // short meandering grooves
            if (Hash(x, y, 41) > 0.996f) worm = 1f;                                // pin holes
            float grain = Hash(x, y, 43) - 0.5f;
            c = S(245, 244, 239) * (1f - worm * 0.07f - seam * 0.09f + grain * 0.02f); c.a = 1;
            h = -worm * 0.6f - seam * 1.2f + grain * 0.05f;
        }, 3f), 0.6f, 0.05f, 0.4f, Color.white));

        public static Material WoodTable() => Get("WoodTable", () => Textured("WoodTable", Make("wood_table", 1024, (float u, float v, int x, int y, out Color c, out float h) =>
        {
            float warp = Fbm(u, v, 51, 2, 16, 4);
            float rings = Mathf.Sin((v * 40f + warp * 6f) * Mathf.PI * 2f) * 0.5f + 0.5f;
            float fine = Fbm(u, v, 53, 64, 512, 2);
            float k = 1f - rings * 0.07f + (fine - 0.5f) * 0.08f;
            c = S(196, 188, 174) * k; c.a = 1;
            h = rings * 0.4f + fine * 0.3f;
        }, 1.2f), 1.0f, 0.42f, 0.25f, Color.white));

        public static Material WoodPanel() => Get("WoodPanel", () => Textured("WoodPanel", Make("wood_panel", 1024, (float u, float v, int x, int y, out Color c, out float h) =>
        {
            // grain runs vertically on the wall panels
            float warp = Fbm(u, v, 61, 16, 2, 4);
            float rings = Mathf.Sin((u * 34f + warp * 5f) * Mathf.PI * 2f) * 0.5f + 0.5f;
            float fine = Fbm(u, v, 63, 512, 64, 2);
            c = S(218, 198, 160) * (1f - rings * 0.08f + (fine - 0.5f) * 0.07f); c.a = 1;
            h = rings * 0.3f + fine * 0.2f;
        }, 1.0f), 1.0f, 0.35f, 0.2f, Color.white));

        public static Material FabricBlue() => Get("FabricBlue", () => Textured("FabricBlue", Make("fabric_blue", 256, (float u, float v, int x, int y, out Color c, out float h) =>
        {
            float wx = Mathf.Sin(u * Mathf.PI * 2 * 64), wy = Mathf.Sin(v * Mathf.PI * 2 * 64);
            float weave = (x / 4 + y / 4) % 2 == 0 ? wx : wy;
            float slub = Fbm(u, v, 71, 8, 8, 3) - 0.5f;
            c = S(44, 74, 140) * (1f + weave * 0.08f + slub * 0.15f + (Hash(x, y, 73) - 0.5f) * 0.08f); c.a = 1;
            h = weave * 0.5f + slub * 0.3f;
        }, 3f), 0.12f, 0.15f, 0.8f, Color.white));

        public static Material CurtainFabric() => Get("CurtainFabric", () => Textured("CurtainFabric", Make("fabric_curtain", 256, (float u, float v, int x, int y, out Color c, out float h) =>
        {
            float slub = Fbm(u, v, 81, 32, 4, 3) - 0.5f;
            float weave = Mathf.Sin(u * Mathf.PI * 2 * 96) * 0.5f;
            c = S(232, 226, 210) * (1f + slub * 0.05f + weave * 0.03f); c.a = 1;
            h = slub * 0.5f + weave * 0.3f;
        }, 2f), 0.25f, 0.2f, 0.15f, Color.white));

        // plain materials
        public static Material Whiteboard() => Lit("Whiteboard", S(250, 250, 249), 0.70f);
        public static Material Aluminium() => Lit("Aluminium", S(200, 202, 204), 0.6f, 0.85f);
        public static Material PaintedMetal() => Lit("PaintedMetal", S(186, 188, 190), 0.45f, 0.4f);
        public static Material BlackPlastic() => Lit("BlackPlastic", S(28, 28, 30), 0.38f);
        public static Material Chrome() => Lit("Chrome", S(220, 220, 222), 0.85f, 1f);
        public static Material WhitePlastic() => Lit("WhitePlastic", S(240, 240, 236), 0.35f);
        public static Material GreyPlastic() => Lit("GreyPlastic", S(90, 92, 96), 0.35f);
        public static Material Baseboard() => Lit("Baseboard", S(150, 144, 134), 0.3f);
        public static Material CabinetPaint() => Lit("CabinetPaint", S(222, 216, 198), 0.35f);
        public static Material SillBoard() => Lit("SillBoard", S(232, 230, 222), 0.4f);
        public static Material TvScreen() => Lit("TvScreen", S(10, 10, 12), 0.92f);
        public static Material BlindSlat() => Lit("BlindSlat", S(214, 214, 210), 0.45f, 0.25f);
        public static Material Cardboard() => Lit("Cardboard", S(176, 140, 96), 0.15f);
        public static Material DoorWood() => Lit("DoorWood", S(170, 128, 86), 0.35f);
        public static Material GlassPane() => Glass("GlassPane", S(200, 222, 226), 0.12f);
        public static Material LightPanel() => Emissive("LightPanel", S(250, 250, 248), new Color(1f, 0.98f, 0.95f), 6f);
        public static Material CorridorLight() => Emissive("CorridorLight", S(250, 250, 248), new Color(1f, 0.97f, 0.92f), 4f);
        public static Material Indicator(string key, Color c) => Emissive(key, c, c, 2.5f);
        public static Material Building(int i) => Lit("Building" + i, Color.HSVToRGB(0.08f + 0.05f * (i % 3), 0.06f + 0.04f * (i % 2), 0.55f + 0.1f * (i % 4)), 0.3f);
        public static Material Ground() => Lit("Ground", S(110, 116, 104), 0.1f);

        static Material Get(string key, Func<Material> make)
        {
            if (cache.TryGetValue(key, out var c) && c != null) return c;
            return make();
        }

        public static void ClearCache() => cache.Clear();
    }
}
