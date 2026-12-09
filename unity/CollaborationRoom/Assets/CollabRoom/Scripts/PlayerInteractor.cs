using UnityEngine;

namespace CollabRoom
{
    /// <summary>Looks at what the camera points at (2 m) and interacts with light switches.</summary>
    [DefaultExecutionOrder(-50)]
    public class PlayerInteractor : MonoBehaviour
    {
        public float range = 2f;
        LightSwitch target;
        FirstPersonController fpc;
        GUIStyle style, shadow;

        void Start() { fpc = GetComponentInParent<FirstPersonController>(); }

        void Update()
        {
            target = null;
            if (Physics.Raycast(transform.position, transform.forward, out var hit, range, ~0, QueryTriggerInteraction.Ignore))
                target = hit.collider.GetComponentInParent<LightSwitch>();
            // runs before FirstPersonController, so a click that only captures the mouse still sees an unlocked cursor here
            if (target == null || Cursor.lockState != CursorLockMode.Locked) return;
            bool flying = fpc != null && fpc.Flying;
            if (InputCompat.PointerDown() || (InputCompat.Down(KeyId.E) && !flying)) target.Interact();
        }

        void OnGUI()
        {
            if (Cursor.lockState != CursorLockMode.Locked) return;
            float cx = Screen.width * 0.5f, cy = Screen.height * 0.5f;
            GUI.color = new Color(0, 0, 0, 0.6f); GUI.DrawTexture(new Rect(cx - 3, cy - 3, 6, 6), Texture2D.whiteTexture);
            GUI.color = new Color(1, 1, 1, 0.9f); GUI.DrawTexture(new Rect(cx - 2, cy - 2, 4, 4), Texture2D.whiteTexture);
            GUI.color = Color.white;
            if (target == null || target.controller == null) return;
            if (style == null)
            {
                style = new GUIStyle(GUI.skin.label) { fontSize = 16, alignment = TextAnchor.UpperCenter };
                style.normal.textColor = Color.white;
                shadow = new GUIStyle(style);
                shadow.normal.textColor = new Color(0, 0, 0, 0.85f);
            }
            string msg = target.controller.LightsOn ? "Click: Lights OFF" : "Click: Lights ON";
            var r = new Rect(cx - 150, cy + 20, 300, 30);
            GUI.Label(new Rect(r.x + 1, r.y + 1, r.width, r.height), msg, shadow);
            GUI.Label(r, msg, style);
        }
    }
}
