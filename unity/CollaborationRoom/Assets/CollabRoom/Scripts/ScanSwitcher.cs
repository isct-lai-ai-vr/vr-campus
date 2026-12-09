using System;
using UnityEngine;

namespace CollabRoom
{
    /// <summary>
    /// Holds the scanned versions of the room and switches between them (Tab / 1 / 2).
    /// Also draws the on-screen help (H to hide).
    /// </summary>
    public class ScanSwitcher : MonoBehaviour
    {
        [Serializable]
        public class ScanEntry
        {
            public string label;
            public GameObject root;
            public Vector3 spawnPosition;
            public float spawnYaw;
        }

        public ScanEntry[] scans = new ScanEntry[0];
        public int activeIndex;
        public FirstPersonController player;
        public bool showHelp = true;

        GUIStyle style;

        void Start() => Activate(activeIndex);

        public void Activate(int index)
        {
            if (scans.Length == 0) return;
            activeIndex = ((index % scans.Length) + scans.Length) % scans.Length;
            for (int i = 0; i < scans.Length; i++)
                if (scans[i].root != null) scans[i].root.SetActive(i == activeIndex);
            if (player != null) player.Teleport(scans[activeIndex].spawnPosition, scans[activeIndex].spawnYaw);
        }

        void Update()
        {
            if (InputCompat.Down(KeyId.Tab)) Activate(activeIndex + 1);
            if (InputCompat.Down(KeyId.Alpha1)) Activate(0);
            if (InputCompat.Down(KeyId.Alpha2) && scans.Length > 1) Activate(1);
            if (InputCompat.Down(KeyId.H)) showHelp = !showHelp;
        }

        void OnGUI()
        {
            if (!showHelp || scans.Length == 0) return;
            if (style == null) style = new GUIStyle(GUI.skin.label) { fontSize = 15, richText = true };
            string mode = player != null && player.Flying ? "FLY" : "WALK";
            string text =
                "<b>Collaboration Room</b>\n" +
                $"Scan: {scans[activeIndex].label}   Mode: {mode}\n" +
                "Click: capture mouse   Esc: release\n" +
                "WASD / Arrows: move   Shift: run   Space: jump\n" +
                "F: fly mode (Q/E down/up)   R: respawn\n" +
                "Tab / 1 / 2: switch scan   H: hide help";
            var rect = new Rect(12, 12, 430, 132);
            GUI.color = new Color(0, 0, 0, 0.55f);
            GUI.DrawTexture(rect, Texture2D.whiteTexture);
            GUI.color = Color.white;
            GUI.Label(new Rect(rect.x + 10, rect.y + 6, rect.width - 20, rect.height - 12), text, style);
        }
    }
}
