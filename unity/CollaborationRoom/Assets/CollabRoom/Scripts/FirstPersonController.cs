using UnityEngine;

namespace CollabRoom
{
    /// <summary>
    /// Simple first-person walker for the scanned room.
    /// Click = capture mouse, Esc = release, WASD/arrows = move, Shift = run, Space = jump,
    /// F = toggle fly mode (Q/E down/up, no collision), R = back to spawn.
    /// </summary>
    [RequireComponent(typeof(CharacterController))]
    public class FirstPersonController : MonoBehaviour
    {
        public Transform cameraPivot;
        public float eyeHeight = 1.6f;
        public float walkSpeed = 1.6f;
        public float runSpeed = 3.5f;
        public float flySpeed = 2.5f;
        public float mouseSensitivity = 2f;
        public float jumpHeight = 0.5f;
        public float gravity = -9.81f;

        CharacterController cc;
        float yaw, pitch;
        Vector3 velocity;
        bool flying;
        Vector3 spawnPos;
        float spawnYaw;

        public bool Flying => flying;

        void Awake()
        {
            cc = GetComponent<CharacterController>();
            if (cameraPivot == null) cameraPivot = GetComponentInChildren<Camera>().transform;
            yaw = transform.eulerAngles.y;
            spawnPos = transform.position;
            spawnYaw = yaw;
        }

        /// <summary>Move the player (and remember the point as the new spawn).</summary>
        public void Teleport(Vector3 position, float newYaw)
        {
            if (cc == null) cc = GetComponent<CharacterController>();
            cc.enabled = false;
            transform.SetPositionAndRotation(position, Quaternion.Euler(0, newYaw, 0));
            yaw = newYaw; pitch = 0; velocity = Vector3.zero;
            if (cameraPivot != null) cameraPivot.localRotation = Quaternion.identity;
            spawnPos = position; spawnYaw = newYaw;
            cc.enabled = !flying;
        }

        void Update()
        {
            if (InputCompat.PointerDown()) SetCursorLocked(true);
            if (InputCompat.Down(KeyId.Escape)) SetCursorLocked(false);

            if (Cursor.lockState == CursorLockMode.Locked)
            {
                Vector2 d = InputCompat.MouseDelta() * mouseSensitivity;
                yaw += d.x;
                pitch = Mathf.Clamp(pitch - d.y, -85f, 85f);
            }
            transform.rotation = Quaternion.Euler(0, yaw, 0);
            cameraPivot.localRotation = Quaternion.Euler(pitch, 0, 0);

            if (InputCompat.Down(KeyId.F)) { flying = !flying; cc.enabled = !flying; velocity = Vector3.zero; }
            if (InputCompat.Down(KeyId.R) || transform.position.y < -10f) Teleport(spawnPos, spawnYaw);

            Vector2 mv = InputCompat.Move();
            bool run = InputCompat.Held(KeyId.Shift);

            if (flying)
            {
                Vector3 dir = cameraPivot.forward * mv.y + cameraPivot.right * mv.x;
                if (InputCompat.Held(KeyId.E)) dir += Vector3.up;
                if (InputCompat.Held(KeyId.Q)) dir += Vector3.down;
                transform.position += dir * flySpeed * (run ? 2.5f : 1f) * Time.deltaTime;
                return;
            }

            Vector3 move = transform.forward * mv.y + transform.right * mv.x;
            if (move.sqrMagnitude > 1f) move.Normalize();
            move *= run ? runSpeed : walkSpeed;

            if (cc.isGrounded && velocity.y < 0f) velocity.y = -1f;
            if (cc.isGrounded && InputCompat.Down(KeyId.Space)) velocity.y = Mathf.Sqrt(-2f * gravity * jumpHeight);
            velocity.y += gravity * Time.deltaTime;

            cc.Move((move + Vector3.up * velocity.y) * Time.deltaTime);
        }

        static void SetCursorLocked(bool locked)
        {
            Cursor.lockState = locked ? CursorLockMode.Locked : CursorLockMode.None;
            Cursor.visible = !locked;
        }
    }
}
