using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace CollabRoom
{
    [Serializable]
    public struct RendererLightmap
    {
        public Renderer renderer;
        public int lightmapIndex;
        public Vector4 scaleOffset;
    }

    /// <summary>One fully baked lighting state (lightmaps, light probes, reflection cubemap, per-renderer lightmap assignment).</summary>
    [Serializable]
    public class LightingState
    {
        public Texture2D[] lightmapColor;
        public Texture2D[] lightmapDir;
        /// <summary>27 floats per probe: probe -> rgb(0..2) -> coefficient(0..8), i.e. sh[rgb, coef].</summary>
        public float[] probeSH;
        public Texture reflection;
        public RendererLightmap[] renderers;
    }

    /// <summary>Swaps between two baked lighting states (room lights ON / OFF) at runtime.</summary>
    public class RoomLightingController : MonoBehaviour
    {
        public LightingState on, off;
        public bool lightsOn = true;
        public Material panelMaterial;
        public Color panelEmissionOn = Color.white;
        public ReflectionProbe reflectionProbe;

        public event Action<bool> Changed;

        readonly List<Material> panelInstances = new List<Material>();

        public bool LightsOn => lightsOn;

        void Awake()
        {
            if (panelMaterial == null) return;
            // one runtime instance shared by all panel renderers; the asset is never modified at runtime
            var inst = new Material(panelMaterial) { name = panelMaterial.name + " (Runtime)" };
            panelInstances.Add(inst);
            foreach (var r in FindObjectsByType<Renderer>(FindObjectsInactive.Include, FindObjectsSortMode.None))
            {
                var mats = r.sharedMaterials;
                bool changed = false;
                for (int i = 0; i < mats.Length; i++)
                    if (mats[i] == panelMaterial) { mats[i] = inst; changed = true; }
                if (changed) r.sharedMaterials = mats;
            }
        }

        void Start() => Apply(lightsOn);

        public void Toggle() => SetLightsOn(!lightsOn);

        public void SetLightsOn(bool value) => Apply(value);

        public void Apply(bool value)
        {
            lightsOn = value;
            var state = value ? on : off;
            ApplyLightingData(state);
            if (reflectionProbe != null && state != null && state.reflection != null)
            {
                try { reflectionProbe.bakedTexture = state.reflection; }
                catch (Exception)
                {
                    reflectionProbe.mode = ReflectionProbeMode.Custom;
                    reflectionProbe.customBakedTexture = state.reflection;
                }
            }
            var col = value ? panelEmissionOn : Color.black;
            foreach (var m in panelInstances)
            {
                m.EnableKeyword("_EMISSION");
                m.SetColor("_EmissionColor", col);
            }
            Changed?.Invoke(value);
        }

#if UNITY_EDITOR
        /// <summary>
        /// Editor-only (no play mode): assigns lightmaps / probes / reflection of a state.
        /// Panel emission is applied to the material ASSET's _EmissionColor; the caller must restore it afterwards.
        /// </summary>
        public void ApplyInEditor(bool value)
        {
            var state = value ? on : off;
            ApplyLightingData(state);
            if (reflectionProbe != null && state != null && state.reflection != null)
                reflectionProbe.bakedTexture = state.reflection;
            if (panelMaterial != null)
            {
                panelMaterial.EnableKeyword("_EMISSION");
                panelMaterial.SetColor("_EmissionColor", value ? panelEmissionOn : Color.black);
            }
        }
#endif

        static void ApplyLightingData(LightingState s)
        {
            if (s == null) return;
            int n = s.lightmapColor != null ? s.lightmapColor.Length : 0;
            var data = new LightmapData[n];
            for (int i = 0; i < n; i++)
            {
                data[i] = new LightmapData
                {
                    lightmapColor = s.lightmapColor[i],
                    lightmapDir = (s.lightmapDir != null && i < s.lightmapDir.Length) ? s.lightmapDir[i] : null
                };
            }
            LightmapSettings.lightmaps = data;

            if (s.renderers != null)
                foreach (var rl in s.renderers)
                {
                    if (rl.renderer == null) continue;
                    rl.renderer.lightmapIndex = rl.lightmapIndex;
                    rl.renderer.lightmapScaleOffset = rl.scaleOffset;
                }

            var lp = LightmapSettings.lightProbes;
            if (lp != null && s.probeSH != null && s.probeSH.Length == lp.count * 27)
            {
                var sh = new SphericalHarmonicsL2[lp.count];
                for (int p = 0; p < lp.count; p++)
                    for (int rgb = 0; rgb < 3; rgb++)
                        for (int c = 0; c < 9; c++)
                            sh[p][rgb, c] = s.probeSH[p * 27 + rgb * 9 + c];
                lp.bakedProbes = sh;
            }
        }
    }
}
