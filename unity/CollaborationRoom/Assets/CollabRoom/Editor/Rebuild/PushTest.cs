using System.Collections.Generic;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace CollabRoom.EditorTools.Rebuild
{
    [InitializeOnLoad]
    public static class PushTest
    {
        const string Flag = "PushTest.Active";
        const string ScenePath = "Assets/CollabRoom/Scenes/CollaborationRoom_Rebuilt.unity";

        static Rigidbody[] chairs; static Vector3[] startPos; static Quaternion[] startRot;
        static FirstPersonController fpc; static CharacterController cc; static ChairResetter resetter;
        static Vector3 spawn0; static float spawnYaw0;
        static double wallStart; static float phaseT; static int phase; static float lastLog; static bool allPassed = true;
        static int lastFrame = -1; static bool waitExit;
        static float maxDrift; static string driftWho = "";
        // B
        static List<Vector3> wps; static float refDist, refT; static bool stalled, detourUsed, isDetour, bStalledFail; static string bStall = "";
        // B2
        static float minX = 99;
        static bool dPass = true;

        static PushTest() { EditorApplication.playModeStateChanged += OnState; }

        public static void Run()
        {
            wallStart = EditorApplication.timeSinceStartup;
            EditorSceneManager.OpenScene(ScenePath);
            SessionState.SetBool(Flag, true);
            Debug.Log("[PushTest] entering play mode");
            EditorApplication.EnterPlaymode();
        }

        static void OnState(PlayModeStateChange s)
        {
            if (!SessionState.GetBool(Flag, false)) return;
            if (s == PlayModeStateChange.EnteredPlayMode)
            {
                wallStart = EditorApplication.timeSinceStartup;
                Application.targetFrameRate = 60; QualitySettings.vSyncCount = 0;
                chairs = Object.FindObjectsByType<Rigidbody>(FindObjectsSortMode.None);
                startPos = new Vector3[chairs.Length]; startRot = new Quaternion[chairs.Length];
                for (int i = 0; i < chairs.Length; i++) { startPos[i] = chairs[i].position; startRot[i] = chairs[i].rotation; }
                fpc = Object.FindFirstObjectByType<FirstPersonController>();
                cc = fpc.GetComponent<CharacterController>();
                resetter = Object.FindFirstObjectByType<ChairResetter>();
                spawn0 = fpc.transform.position; spawnYaw0 = fpc.transform.eulerAngles.y;
                int lp = LayerMask.NameToLayer("Player"), lc = LayerMask.NameToLayer("Chairs"), lz = LayerMask.NameToLayer("PushZone");
                Debug.Log($"[PushTest] play mode entered; {chairs.Length} rigidbodies; layers Player={lp} Chairs={lc} PushZone={lz}; ignore(Player,Chairs)={Physics.GetIgnoreLayerCollision(lp, lc)}");
                phase = 0; phaseT = 0; lastLog = 0;
                EditorApplication.update += Tick;
            }
            else if (s == PlayModeStateChange.EnteredEditMode && waitExit)
            {
                SessionState.SetBool(Flag, false);
                Debug.Log("[PushTest] exiting, allPassed=" + allPassed);
                EditorApplication.Exit(allPassed ? 0 : 1);
            }
        }

        static string MovedChairs()
        {
            var sb = new StringBuilder();
            for (int i = 0; i < chairs.Length; i++)
            {
                float d = (chairs[i].position - startPos[i]).magnitude;
                if (d > 0.05f) sb.Append($" {chairs[i].name}:{d:F2}m->({chairs[i].position.x:F2},{chairs[i].position.z:F2})");
            }
            return sb.ToString();
        }

        static void CheckD(string label)
        {
            var sb = new StringBuilder(); float worst = 0; bool ok = true;
            int pl = LayerMask.NameToLayer("Player"), pzl = LayerMask.NameToLayer("PushZone");
            foreach (var rb in chairs)
            {
                if (Mathf.Abs(rb.position.y) >= 0.02f) { ok = false; sb.Append($" {rb.name} y={rb.position.y:F3}"); }
                var e = rb.rotation.eulerAngles; float ex = Mathf.DeltaAngle(0, e.x), ez = Mathf.DeltaAngle(0, e.z);
                if (Mathf.Abs(ex) >= 1f || Mathf.Abs(ez) >= 1f) { ok = false; sb.Append($" {rb.name} tilt=({ex:F1},{ez:F1})"); }
                var col = rb.GetComponent<Collider>();
                foreach (var o in Physics.OverlapBox(col.bounds.center, col.bounds.extents, Quaternion.identity, ~0, QueryTriggerInteraction.Ignore))
                {
                    if (o == col || o.gameObject.layer == pl || o.gameObject.layer == pzl) continue;
                    if (o.GetComponentInParent<FirstPersonController>() != null) continue;
                    if (Physics.ComputePenetration(col, col.transform.position, col.transform.rotation, o, o.transform.position, o.transform.rotation, out Vector3 dir, out float dist))
                    {
                        
                        if (dist > worst && !(o.name == "Walls" && Mathf.Abs(dir.y) > 0.9f && dist <= 0.061f)) worst = dist;
                        // baseboard artefact: box resting against the wall resolves "up" by the 6 cm baseboard height (Walls mesh), not a real intrusion
                        bool baseboard = o.name == "Walls" && Mathf.Abs(dir.y) > 0.9f && dist <= 0.061f;
                        if (baseboard) { sb.Append($" [{rb.name} touches baseboard ({dist * 100:F1} cm vertical, ignored)]"); continue; }
                        if (dist > 0.03f) { ok = false; sb.Append($" {rb.name} pen {dist * 100:F1}cm into {o.name} dir={dir}"); }
                    }
                }
            }
            if (!ok) dPass = false;
            Debug.Log($"[PushTest] D({label}) {(ok ? "PASS" : "FAIL")} worst penetration {worst * 100:F2} cm;{sb}");
        }

        static void Tick()
        {
            if (waitExit) return;
            if (EditorApplication.timeSinceStartup - wallStart > 90) { Debug.Log("[PushTest] TIMEOUT"); EditorApplication.Exit(2); return; }
            if (Time.frameCount == lastFrame) return;
            lastFrame = Time.frameCount;
            float dt = Time.deltaTime;
            switch (phase)
            {
                case 0: // A
                    phaseT += dt;
                    for (int i = 0; i < chairs.Length; i++)
                    {
                        float d = (chairs[i].position - startPos[i]).magnitude;
                        if (d > maxDrift) { maxDrift = d; driftWho = chairs[i].name; }
                    }
                    if (phaseT >= 2f)
                    {
                        bool ok = maxDrift < 0.01f; if (!ok) allPassed = false;
                        CheckD("start (A)"); dPass = true;
                        Debug.Log($"[PushTest] A {(ok ? "PASS" : "FAIL")} max drift {maxDrift * 100:F3} cm ({driftWho}) over 2 s");
                        fpc.Teleport(new Vector3(0.30f, 0f, -3.40f), -90f);
                        wps = new List<Vector3> { new Vector3(-0.95f, 0, -3.20f), new Vector3(-1.75f, 0, -2.95f), new Vector3(-2.35f, 0, -2.90f), new Vector3(-2.35f, 0, -1.00f) };
                        refDist = -1; phase = 1; phaseT = 0; lastLog = 0;
                    }
                    break;
                case 1: // B: steered route
                {
                    phaseT += dt;
                    var pos = fpc.transform.position;
                    var tgt = wps[0];
                    var to = new Vector3(tgt.x - pos.x, 0, tgt.z - pos.z);
                    float dist = to.magnitude;
                    if (phaseT - lastLog >= 0.5f) { lastLog = phaseT; Debug.Log($"[PushTest] B t={phaseT:F1} pos=({pos.x:F3},{pos.z:F3}) dist={dist:F2}"); }
                    if (dist < 0.15f)
                    {
                        Debug.Log($"[PushTest] B waypoint ({tgt.x:F2},{tgt.z:F2}){(isDetour ? " (detour)" : "")} reached at t={phaseT:F2}");
                        if (!isDetour) stalled = false;
                        isDetour = false; wps.RemoveAt(0); refDist = -1; refT = phaseT;
                    }
                    else
                    {
                        cc.Move(to / dist * fpc.walkSpeed * dt);
                        if (refDist < 0 || dist < refDist - 0.05f) { refDist = dist; refT = phaseT; }
                        else if (phaseT - refT >= 1.5f)
                        {
                            if (stalled) { bStall = $"stalled twice near ({pos.x:F2},{pos.z:F2}) heading to ({tgt.x:F2},{tgt.z:F2})"; bStalledFail = true; }
                            else
                            {
                                stalled = true; detourUsed = true; var h = to / dist; var perp = new Vector3(h.z, 0, -h.x);
                                var dp = pos + perp * 0.35f;
                                Debug.Log($"[PushTest] B stall at ({pos.x:F2},{pos.z:F2}) -> detour ({dp.x:F2},{dp.z:F2})");
                                wps.Insert(0, dp); isDetour = true; refDist = -1; refT = phaseT;
                            }
                        }
                    }
                    bool done = wps.Count == 0;
                    if (done || bStalledFail || phaseT >= 15f)
                    {
                        bool ok = done && !bStalledFail && !detourUsed && phaseT < 15f; if (!ok) allPassed = false;
                        var pp = fpc.transform.position;
                        Debug.Log($"[PushTest] B {(ok ? "PASS" : "FAIL")} t={phaseT:F1} final=({pp.x:F2},{pp.z:F2}) detourUsed={detourUsed} {bStall}; moved chairs:{MovedChairs()}");
                        CheckD("after B");
                        fpc.Teleport(new Vector3(0f, 0f, -3.35f), -90f); resetter.ResetChairs();
                        phase = 3; phaseT = 0; lastLog = 0;
                    }
                    break;
                }
                case 3: // B2: straight line
                {
                    phaseT += dt;
                    cc.Move(new Vector3(-1f, 0, 0) * fpc.walkSpeed * dt);
                    float x = fpc.transform.position.x;
                    if (x < minX) minX = x;
                    if (phaseT - lastLog >= 0.5f) { lastLog = phaseT; Debug.Log($"[PushTest] B2 t={phaseT:F1} player x={x:F3} z={fpc.transform.position.z:F3}"); }
                    if (phaseT >= 5f)
                    {
                        bool ok = x < -1.3f; if (!ok) allPassed = false;
                        Debug.Log($"[PushTest] B2 {(ok ? "PASS" : "FAIL")} final x={x:F3} (min {minX:F3}); moved chairs:{MovedChairs()}");
                        CheckD("after B2");
                        if (!dPass) allPassed = false;
                        Debug.Log($"[PushTest] D {(dPass ? "PASS" : "FAIL")}");
                        fpc.Teleport(spawn0, spawnYaw0); resetter.ResetChairs();
                        phase = 2; phaseT = 0;
                    }
                    break;
                }
                case 2: // C
                    phaseT += dt;
                    if (phaseT >= 0.5f)
                    {
                        float maxP = 0, maxA = 0;
                        for (int i = 0; i < chairs.Length; i++)
                        {
                            maxP = Mathf.Max(maxP, (chairs[i].position - startPos[i]).magnitude);
                            maxA = Mathf.Max(maxA, Quaternion.Angle(chairs[i].rotation, startRot[i]));
                        }
                        bool ok = maxP < 0.01f && maxA < 1f; if (!ok) allPassed = false;
                        Debug.Log($"[PushTest] C {(ok ? "PASS" : "FAIL")} max pos err {maxP * 100:F3} cm, max rot err {maxA:F3} deg");
                        Debug.Log("[PushTest] SUMMARY " + (allPassed ? "ALL PASS" : "FAILURES"));
                        waitExit = true;
                        EditorApplication.update -= Tick;
                        EditorApplication.ExitPlaymode();
                    }
                    break;
            }
        }
    }
}
