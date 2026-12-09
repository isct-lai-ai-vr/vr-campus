using UnityEngine;

namespace CollabRoom
{
    /// <summary>
    /// Player side of chair pushing. The Player layer does not collide with the Chairs layer, so chairs never block the
    /// CharacterController; the child PushZone (see PushZone.cs) shoves chairs sideways out of the way instead.
    /// </summary>
    [RequireComponent(typeof(CharacterController))]
    public class PlayerPusher : MonoBehaviour
    {
        public const string PlayerLayerName = "Player", ChairsLayerName = "Chairs";

        CharacterController controller;
        Vector3 lastPos;
        Vector3 horizontalVelocity;

        /// <summary>Horizontal velocity of the player, measured per physics step (independent of Move() call order).</summary>
        public Vector3 HorizontalVelocity => horizontalVelocity;
        public CharacterController Controller => controller;

        void Awake()
        {
            controller = GetComponent<CharacterController>();
            int p = LayerMask.NameToLayer(PlayerLayerName), c = LayerMask.NameToLayer(ChairsLayerName);
            if (p >= 0 && c >= 0) Physics.IgnoreLayerCollision(p, c, true);
            lastPos = transform.position;
        }

        void FixedUpdate()
        {
            var d = transform.position - lastPos; d.y = 0;
            lastPos = transform.position;
            var v = d / Mathf.Max(Time.fixedDeltaTime, 1e-4f);
            if (v.magnitude > 6f) v = Vector3.zero; // teleport / respawn
            horizontalVelocity = v;
        }
    }
}
