using UnityEngine;

namespace CollabRoom
{
    /// <summary>Remembers the start pose of every child Rigidbody; C restores them.</summary>
    public class ChairResetter : MonoBehaviour
    {
        Rigidbody[] bodies;
        Vector3[] pos;
        Quaternion[] rot;

        void Awake()
        {
            bodies = GetComponentsInChildren<Rigidbody>(true);
            pos = new Vector3[bodies.Length]; rot = new Quaternion[bodies.Length];
            for (int i = 0; i < bodies.Length; i++) { pos[i] = bodies[i].position; rot[i] = bodies[i].rotation; }
        }

        void Update() { if (InputCompat.Down(KeyId.C)) ResetChairs(); }

        public void ResetChairs()
        {
            for (int i = 0; i < bodies.Length; i++)
            {
                var rb = bodies[i];
                rb.linearVelocity = Vector3.zero; rb.angularVelocity = Vector3.zero;
                rb.position = pos[i]; rb.rotation = rot[i];
                rb.transform.SetPositionAndRotation(pos[i], rot[i]);
                rb.WakeUp();
            }
        }
    }
}
