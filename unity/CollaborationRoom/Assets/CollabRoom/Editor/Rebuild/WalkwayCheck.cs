using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace CollabRoom.EditorTools.Rebuild
{
    /// <summary>
    /// Checks that the player capsule fits through the walkways behind the chairs.
    /// For every sample along a walkway it searches across the walkway for a free capsule position.
    /// </summary>
    public static class WalkwayCheck
    {
        const string ScenePath = "Assets/CollabRoom/Scenes/CollaborationRoom_Rebuilt.unity";

        [MenuItem("Collab Room/Rebuilt/Check Walkways")]
        public static void Check()
        {
            EditorSceneManager.OpenScene(ScenePath);
            Physics.SyncTransforms();
            var cc = Object.FindAnyObjectByType<CharacterController>();
            float r = cc != null ? cc.radius : 0.25f;
            var sb = new StringBuilder($"[Walkway] player radius {r:F2}\n");
            // walkway: run along Z, search across X
            Line(sb, "window side (behind left chairs)", alongZ: true, -3.10f, 3.30f, -2.66f, -1.80f, r);
            Line(sb, "wall side (behind right chairs)", alongZ: true, -0.40f, 3.30f, 1.80f, 2.48f, r);
            // walkway: run along X, search across Z
            Line(sb, "entrance side (behind bottom row)", alongZ: false, -0.40f, 2.30f, -3.75f, -3.00f, r);
            Debug.Log(sb.ToString());
        }

        static void Line(StringBuilder sb, string name, bool alongZ, float a0, float a1, float c0, float c1, float r)
        {
            int samples = 0, blocked = 0, tight = 0; float worstClear = float.MaxValue; string blockedAt = "";
            for (float a = a0; a <= a1 + 1e-4f; a += 0.05f)
            {
                samples++;
                int free = 0; float best = 0, run = 0;
                for (float c = c0; c <= c1 + 1e-4f; c += 0.01f)
                {
                    Vector3 p = alongZ ? new Vector3(c, 0, a) : new Vector3(a, 0, c);
                    bool ok = !Physics.CheckCapsule(p + Vector3.up * (r + 0.02f), p + Vector3.up * (1.7f - r), r, ~(1 << FurnitureKit.ChairsLayer), QueryTriggerInteraction.Ignore);
                    if (ok) { free++; run += 0.01f; best = Mathf.Max(best, run); } else run = 0;
                }
                // 'best' = width of free centre positions; real clearance = best + 2r (only meaningful where passable)
                if (free == 0) { blocked++; if (blockedAt.Length < 120) blockedAt += $"{a:F2} "; continue; }
                worstClear = Mathf.Min(worstClear, best + 2 * r);
                if (best < 0.10f) tight++;                               // < 10 cm of sideways slack: feels like getting stuck
            }
            sb.AppendLine($"  {name}: {samples - blocked}/{samples} passable, {tight} tight (<10 cm slack), narrowest passable clearance ≈ {worstClear:F2} m" +
                          (blocked > 0 ? $", BLOCKED at {(alongZ ? "z" : "x")} = {blockedAt}" : ""));
        }

        /// <summary>Batch helper: regenerate the room, then run the check.</summary>
        public static void RebuildAndCheck()
        {
            RoomRebuilder.All();
            Check();
        }
    }
}
