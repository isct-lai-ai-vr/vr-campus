using UnityEngine;

namespace CollabRoom
{
    /// <summary>Trigger around the player that shoves office chairs sideways, out of the walking path.</summary>
    public class PushZone : MonoBehaviour
    {
        PlayerPusher pusher;

        void Awake() { pusher = GetComponentInParent<PlayerPusher>(); }

        void OnTriggerStay(Collider other)
        {
            if (pusher == null) return;
            var rb = other.attachedRigidbody;
            if (rb == null || rb.isKinematic) return;

            Vector3 move = pusher.HorizontalVelocity;
            Vector3 away = rb.worldCenterOfMass - pusher.transform.position; away.y = 0;
            if (away.sqrMagnitude < 1e-6f) away = pusher.transform.right;
            Vector3 dir; float speed;
            if (move.magnitude > 0.1f)
            {
                Vector3 m = move.normalized;
                Vector3 lateral = away - Vector3.Dot(away, m) * m;
                if (lateral.magnitude < 0.05f)
                {
                    float s = Mathf.Sign(Vector3.Cross(m, away).y);
                    if (s == 0f) s = 1f;
                    lateral = new Vector3(m.z, 0, -m.x) * s; // perpendicular on the side given by cross(m, away).y
                }
                dir = (lateral.normalized * 1.0f + m * 0.5f).normalized;
                speed = Mathf.Clamp(move.magnitude, 0.6f, 3.5f) * 1.15f;
            }
            else { dir = away.normalized; speed = 0.6f; }
            var lv = rb.linearVelocity;
            rb.linearVelocity = new Vector3(dir.x * speed, lv.y, dir.z * speed);
            rb.WakeUp();
        }
    }
}
