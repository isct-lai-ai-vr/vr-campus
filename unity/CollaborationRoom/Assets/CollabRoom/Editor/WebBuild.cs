using System;
using System.Diagnostics;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace CollabRoom.EditorTools
{
    public static class WebBuild
    {
        const string ScenePath = "Assets/CollabRoom/Scenes/CollaborationRoom_Rebuilt.unity";
        static readonly string[] BigTextures =
        {
            "Assets/CollabRoom/Generated/room_albedo.jpg",
            "Assets/CollabRoom/Generated/colaborate_room_albedo.jpg",
        };

        /// <summary>
        /// SSAO was switched off (baked AO looks cleaner), but a disabled feature still asks for its shaders at runtime,
        /// and builds strip them -> "Couldn't find the required resources for the ScreenSpaceAmbientOcclusion render feature".
        /// Remove the feature from the renderer entirely.
        /// </summary>
        static void RemoveDisabledSsao()
        {
            var rd = AssetDatabase.LoadAssetAtPath<UnityEngine.Rendering.Universal.UniversalRendererData>("Assets/Settings/PC_Renderer.asset");
            if (rd == null) return;
            var f = rd.rendererFeatures.Find(x => x != null && x.GetType().Name == "ScreenSpaceAmbientOcclusion");
            if (f == null || f.isActive) return;
            rd.rendererFeatures.Remove(f);
            AssetDatabase.RemoveObjectFromAsset(f);
            UnityEngine.Object.DestroyImmediate(f, true);
            var so = new SerializedObject(rd);
            var map = so.FindProperty("m_RendererFeatureMap");
            map.ClearArray();
            foreach (var feat in rd.rendererFeatures)
            {
                if (feat == null || !AssetDatabase.TryGetGUIDAndLocalFileIdentifier(feat, out string _, out long id)) continue;
                map.InsertArrayElementAtIndex(map.arraySize);
                map.GetArrayElementAtIndex(map.arraySize - 1).longValue = id;
            }
            so.ApplyModifiedPropertiesWithoutUndo();
            EditorUtility.SetDirty(rd);
            AssetDatabase.SaveAssets();
            UnityEngine.Debug.Log("[WebBuild] Removed the disabled SSAO renderer feature");
        }

        [MenuItem("Collab Room/Build Web (WebGL)")]
        public static void BuildWebGL()
        {
            var sw = Stopwatch.StartNew();
            string projectDir = Path.GetFullPath(Path.Combine(Application.dataPath, ".."));
            string outDir = Path.Combine(projectDir, "Build", "WebGL");

            if (EditorUserBuildSettings.activeBuildTarget != BuildTarget.WebGL)
            {
                if (!EditorUserBuildSettings.SwitchActiveBuildTarget(BuildTargetGroup.WebGL, BuildTarget.WebGL))
                    throw new Exception("[WebBuild] Failed to switch to WebGL");
            }

            PlayerSettings.productName = "Collaboration Room";
            PlayerSettings.companyName = "M-lab";
            PlayerSettings.runInBackground = true;
            PlayerSettings.defaultWebScreenWidth = 1280;
            PlayerSettings.defaultWebScreenHeight = 720;
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
            PlayerSettings.WebGL.decompressionFallback = true;
            PlayerSettings.WebGL.dataCaching = true;
            PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.ExplicitlyThrownExceptionsOnly;
            PlayerSettings.WebGL.linkerTarget = WebGLLinkerTarget.Wasm;
            PlayerSettings.WebGL.template = "PROJECT:CollabRoom";   // Assets/WebGLTemplates/CollabRoom: full-window canvas + start card
            RemoveDisabledSsao();

            foreach (var path in BigTextures)
            {
                var imp = AssetImporter.GetAtPath(path) as TextureImporter;
                if (imp == null) { UnityEngine.Debug.LogWarning("[WebBuild] Texture not found: " + path); continue; }
                imp.SetPlatformTextureSettings(new TextureImporterPlatformSettings
                {
                    name = "WebGL",
                    overridden = true,
                    maxTextureSize = 2048,
                    format = TextureImporterFormat.Automatic,
                });
                imp.SaveAndReimport();
            }

            var opts = new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = outDir,
                target = BuildTarget.WebGL,
                options = BuildOptions.None,
            };
            BuildReport report = BuildPipeline.BuildPlayer(opts);
            sw.Stop();
            var summary = report.summary;
            UnityEngine.Debug.Log($"[WebBuild] Result: {summary.result}, size: {summary.totalSize / (1024.0 * 1024.0):F1} MB, duration: {sw.Elapsed}");
            if (summary.result != BuildResult.Succeeded)
                throw new Exception("[WebBuild] Build failed: " + summary.result);

            foreach (var f in new[] { "serve.ps1", "serve.bat" })
            {
                string src = Path.Combine(projectDir, "Tools", f);
                if (File.Exists(src)) File.Copy(src, Path.Combine(outDir, f), true);
                else UnityEngine.Debug.LogWarning("[WebBuild] Missing " + src);
            }
            UnityEngine.Debug.Log("[WebBuild] Output: " + outDir);
            ExportToSite(projectDir, outDir);
        }

        /// <summary>
        /// Also publish the build into a static-site folder (the vr-campus GitHub Pages repo's collaboration-room/):
        ///  - batch:  -siteDir "<path>\collaboration-room"
        ///  - or automatically when this project lives inside the repo as unity/CollaborationRoom (→ ../../collaboration-room).
        /// Only the web files (index.html + Build/) are copied, not the local preview-server scripts.
        /// </summary>
        static void ExportToSite(string projectDir, string outDir)
        {
            string site = null;
            var args = Environment.GetCommandLineArgs();
            for (int i = 0; i < args.Length - 1; i++) if (args[i] == "-siteDir") site = args[i + 1];
            if (site == null)
            {
                string guess = Path.GetFullPath(Path.Combine(projectDir, "..", "..", "collaboration-room"));
                if (Directory.Exists(guess)) site = guess;
            }
            if (string.IsNullOrEmpty(site)) return;

            site = Path.GetFullPath(site);
            string siteBuild = Path.Combine(site, "Build");
            if (Directory.Exists(siteBuild))
            {
                // safety: only replace a folder that already holds a Unity web build
                if (Directory.GetFiles(siteBuild, "*.loader.js").Length == 0)
                    throw new Exception("[WebBuild] Refusing to overwrite " + siteBuild + ": it is not a Unity WebGL build folder");
                Directory.Delete(siteBuild, true);
            }
            Directory.CreateDirectory(siteBuild);
            foreach (var f in Directory.GetFiles(Path.Combine(outDir, "Build")))
                File.Copy(f, Path.Combine(siteBuild, Path.GetFileName(f)), true);
            File.Copy(Path.Combine(outDir, "index.html"), Path.Combine(site, "index.html"), true);
            UnityEngine.Debug.Log("[WebBuild] Exported site to: " + site);
        }
    }
}
