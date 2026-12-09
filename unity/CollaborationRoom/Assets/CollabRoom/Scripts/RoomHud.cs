using UnityEngine;

namespace CollabRoom
{
    /// <summary>On-screen help for the rebuilt room; G compares with the 3D scan, H hides the help.</summary>
    public class RoomHud : MonoBehaviour
    {
        public GameObject[] rebuilt;
        public GameObject scan;
        public bool showHelp = true;

        GUIStyle style;

        void Update()
        {
            if (InputCompat.Down(KeyId.H)) showHelp = !showHelp;
            if (InputCompat.Down(KeyId.G))
            {
                bool scanOn = scan != null && scan.activeSelf;
                bool showScan = !scanOn;
                if (scan != null) scan.SetActive(showScan);
                if (rebuilt != null) foreach (var r in rebuilt) if (r != null) r.SetActive(!showScan);
            }
        }

        void OnGUI()
        {
            if (!showHelp) return;
            if (style == null) style = new GUIStyle(GUI.skin.label) { fontSize = 15, richText = true };
            bool scanOn = scan != null && scan.activeSelf;
            string text =
                "<b>Collaboration Room (rebuilt)</b>\n" +
                $"Showing: {(scanOn ? "3D scan" : "rebuilt model")}\n" +
#if UNITY_WEBGL && !UNITY_EDITOR
                "Click the view to start (mouse look)   Esc: release mouse\n" +
#else
                "Click: capture mouse   Esc: release\n" +
#endif
                "WASD / Arrows: move   Shift: run   Space: jump\n" +
                "F: fly mode (Q/E down/up)   R: respawn\n" +
                "Walk into chairs to push them   C: reset chairs\n" +
                "Aim at light switch + Click: room lights on/off\n" +
                "G: compare with 3D scan   H: hide help";
            var rect = new Rect(12, 12, 430, 174);
            GUI.color = new Color(0, 0, 0, 0.55f);
            GUI.DrawTexture(rect, Texture2D.whiteTexture);
            GUI.color = Color.white;
            GUI.Label(new Rect(rect.x + 10, rect.y + 6, rect.width - 20, rect.height - 12), text, style);
        }
    }
}
