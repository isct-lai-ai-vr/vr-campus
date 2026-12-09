using UnityEngine;

namespace CollabRoom
{
    /// <summary>Wall rocker switch with a green pilot LED (lit while the room lights are off).</summary>
    public class LightSwitch : MonoBehaviour
    {
        public RoomLightingController controller;
        public Transform rocker;
        public Renderer pilotLed;
        public float tilt = 8f;

        Material ledMat;
        AudioSource audioSrc;

        void Awake()
        {
            audioSrc = gameObject.AddComponent<AudioSource>();
            audioSrc.spatialBlend = 1f; audioSrc.minDistance = 0.5f; audioSrc.playOnAwake = false;
            audioSrc.clip = MakeClick();
            if (pilotLed != null) { ledMat = new Material(pilotLed.sharedMaterial); pilotLed.sharedMaterial = ledMat; }
        }

        void OnEnable() { if (controller != null) controller.Changed += Refresh; }
        void OnDisable() { if (controller != null) controller.Changed -= Refresh; }
        void Start() { if (controller != null) Refresh(controller.LightsOn); }

        public void Interact()
        {
            if (controller == null) return;
            controller.Toggle();
            if (audioSrc != null) audioSrc.Play();
        }

        void Refresh(bool on)
        {
            if (rocker != null) rocker.localRotation = Quaternion.Euler(0, 0, on ? -tilt : tilt); // switch faces -X: a negative Z rotation moves the top edge toward +X (into the wall) = pressed in when ON
            if (ledMat != null)
            {
                var c = on ? new Color(0.02f, 0.03f, 0.02f) : new Color(0.2f, 1f, 0.3f) * 2f;
                ledMat.EnableKeyword("_EMISSION");
                ledMat.SetColor("_EmissionColor", c);
            }
        }

        static AudioClip MakeClick()
        {
            const int rate = 44100;
            int n = rate * 30 / 1000;
            var d = new float[n];
            var rng = new System.Random(3);
            for (int i = 0; i < n; i++)
            {
                float t = i / (float)rate;
                float env = Mathf.Exp(-t * 200f);
                float noise = (float)(rng.NextDouble() * 2 - 1);
                float tick = Mathf.Sin(2 * Mathf.PI * 2000f * t) * Mathf.Exp(-t * 600f);
                d[i] = (noise * 0.5f + tick * 0.6f) * env;
            }
            var clip = AudioClip.Create("SwitchClick", n, 1, rate, false);
            clip.SetData(d, 0);
            return clip;
        }
    }
}
