using UnityEngine;
#if ENABLE_INPUT_SYSTEM && !ENABLE_LEGACY_INPUT_MANAGER
using UnityEngine.InputSystem;
#endif

namespace CollabRoom
{
    public enum KeyId { W, A, S, D, Up, Down, Left, Right, Q, E, F, R, H, Space, Shift, Tab, Alpha1, Alpha2, Escape, G, C }

    /// <summary>Works with both the legacy Input Manager and the Input System package.</summary>
    public static class InputCompat
    {
#if ENABLE_INPUT_SYSTEM && !ENABLE_LEGACY_INPUT_MANAGER
        static Key Map(KeyId k)
        {
            switch (k)
            {
                case KeyId.W: return Key.W; case KeyId.A: return Key.A; case KeyId.S: return Key.S; case KeyId.D: return Key.D;
                case KeyId.Up: return Key.UpArrow; case KeyId.Down: return Key.DownArrow;
                case KeyId.Left: return Key.LeftArrow; case KeyId.Right: return Key.RightArrow;
                case KeyId.Q: return Key.Q; case KeyId.E: return Key.E; case KeyId.F: return Key.F;
                case KeyId.C: return Key.C; case KeyId.R: return Key.R; case KeyId.G: return Key.G; case KeyId.H: return Key.H; case KeyId.Space: return Key.Space;
                case KeyId.Shift: return Key.LeftShift; case KeyId.Tab: return Key.Tab;
                case KeyId.Alpha1: return Key.Digit1; case KeyId.Alpha2: return Key.Digit2;
                default: return Key.Escape;
            }
        }
        public static bool Held(KeyId k)
        {
            var kb = Keyboard.current; if (kb == null) return false;
            if (k == KeyId.Shift) return kb.leftShiftKey.isPressed || kb.rightShiftKey.isPressed;
            return kb[Map(k)].isPressed;
        }
        public static bool Down(KeyId k)
        {
            var kb = Keyboard.current; if (kb == null) return false;
            return kb[Map(k)].wasPressedThisFrame;
        }
        public static Vector2 MouseDelta()
        {
            var m = Mouse.current; return m == null ? Vector2.zero : m.delta.ReadValue() * 0.1f;
        }
        public static bool PointerDown() { var m = Mouse.current; return m != null && m.leftButton.wasPressedThisFrame; }
#else
        static KeyCode Map(KeyId k)
        {
            switch (k)
            {
                case KeyId.W: return KeyCode.W; case KeyId.A: return KeyCode.A; case KeyId.S: return KeyCode.S; case KeyId.D: return KeyCode.D;
                case KeyId.Up: return KeyCode.UpArrow; case KeyId.Down: return KeyCode.DownArrow;
                case KeyId.Left: return KeyCode.LeftArrow; case KeyId.Right: return KeyCode.RightArrow;
                case KeyId.Q: return KeyCode.Q; case KeyId.E: return KeyCode.E; case KeyId.F: return KeyCode.F;
                case KeyId.C: return KeyCode.C; case KeyId.R: return KeyCode.R; case KeyId.G: return KeyCode.G; case KeyId.H: return KeyCode.H; case KeyId.Space: return KeyCode.Space;
                case KeyId.Shift: return KeyCode.LeftShift; case KeyId.Tab: return KeyCode.Tab;
                case KeyId.Alpha1: return KeyCode.Alpha1; case KeyId.Alpha2: return KeyCode.Alpha2;
                default: return KeyCode.Escape;
            }
        }
        public static bool Held(KeyId k)
        {
            if (k == KeyId.Shift) return Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift);
            return Input.GetKey(Map(k));
        }
        public static bool Down(KeyId k) => Input.GetKeyDown(Map(k));
        public static Vector2 MouseDelta() => new Vector2(Input.GetAxisRaw("Mouse X"), Input.GetAxisRaw("Mouse Y"));
        public static bool PointerDown() => Input.GetMouseButtonDown(0);
#endif

        /// <summary>WASD / arrow keys as a 2D vector (x = strafe, y = forward).</summary>
        public static Vector2 Move()
        {
            float x = (Held(KeyId.D) || Held(KeyId.Right) ? 1f : 0f) - (Held(KeyId.A) || Held(KeyId.Left) ? 1f : 0f);
            float y = (Held(KeyId.W) || Held(KeyId.Up) ? 1f : 0f) - (Held(KeyId.S) || Held(KeyId.Down) ? 1f : 0f);
            return new Vector2(x, y);
        }
    }
}
