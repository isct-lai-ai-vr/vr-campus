using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace CollabRoom.EditorTools.Rebuild
{
    /// <summary>
    /// Accumulates procedural geometry (boxes, rounded boxes, cylinders, free surfaces) into one mesh
    /// with one sub-mesh per material. UVs are in metres (box-projected), so materials set tiling per metre.
    /// </summary>
    public class MeshKit
    {
        readonly List<Vector3> verts = new List<Vector3>();
        readonly List<Vector3> norms = new List<Vector3>();
        readonly List<Vector2> uvs = new List<Vector2>();
        readonly List<Material> mats = new List<Material>();
        readonly List<List<int>> subs = new List<List<int>>();

        /// <summary>Transform applied to everything added (rotation + translation, uniform scale only).</summary>
        public Matrix4x4 Xf = Matrix4x4.identity;

        public bool IsEmpty => verts.Count == 0;

        List<int> Sub(Material m)
        {
            int i = mats.IndexOf(m);
            if (i < 0) { mats.Add(m); subs.Add(new List<int>()); i = mats.Count - 1; }
            return subs[i];
        }

        int V(Vector3 p, Vector3 n, Vector2 uv)
        {
            verts.Add(Xf.MultiplyPoint3x4(p));
            norms.Add(Xf.MultiplyVector(n).normalized);
            uvs.Add(uv);
            return verts.Count - 1;
        }

        /// <summary>Adds triangle (a,b,c) oriented so that its front face points along 'facing' (in local space).</summary>
        void Tri(List<int> s, int a, int b, int c, Vector3 pa, Vector3 pb, Vector3 pc, Vector3 facing)
        {
            if (Vector3.Dot(Vector3.Cross(pb - pa, pc - pa), facing) >= 0f) { s.Add(a); s.Add(b); s.Add(c); }
            else { s.Add(a); s.Add(c); s.Add(b); }
        }

        public void Quad(Material m, Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 n, Vector2 ua, Vector2 ub, Vector2 uc, Vector2 ud)
        {
            var s = Sub(m);
            int i0 = V(a, n, ua), i1 = V(b, n, ub), i2 = V(c, n, uc), i3 = V(d, n, ud);
            Tri(s, i0, i1, i2, a, b, c, n);
            Tri(s, i0, i2, i3, a, c, d, n);
        }

        static void FaceAxes(Vector3 n, out Vector3 u, out Vector3 v)
        {
            if (Mathf.Abs(n.y) > 0.5f) { u = Vector3.right; v = Vector3.forward; }
            else { u = Vector3.Cross(n, Vector3.up).normalized; v = Vector3.up; }
        }

        /// <summary>Axis-aligned (in local space) box. 'skip' lists face normals to omit, e.g. Vector3.down.</summary>
        public void Box(Material m, Vector3 center, Vector3 size, params Vector3[] skip)
        {
            Vector3 h = size * 0.5f;
            foreach (var n in new[] { Vector3.right, Vector3.left, Vector3.up, Vector3.down, Vector3.forward, Vector3.back })
            {
                bool skipIt = false; foreach (var s in skip) if (s == n) skipIt = true;
                if (skipIt) continue;
                FaceAxes(n, out var u, out var v);
                float hn = Mathf.Abs(Vector3.Dot(h, n)), hu = Mathf.Abs(Vector3.Dot(h, u)), hv = Mathf.Abs(Vector3.Dot(h, v));
                Vector3 c = center + n * hn;
                Vector3 a = c - u * hu - v * hv, b = c - u * hu + v * hv, cc = c + u * hu + v * hv, d = c + u * hu - v * hv;
                Quad(m, a, b, cc, d, n, UV(a, u, v), UV(b, u, v), UV(cc, u, v), UV(d, u, v));
            }
        }

        static Vector2 UV(Vector3 p, Vector3 u, Vector3 v) => new Vector2(Vector3.Dot(p, u), Vector3.Dot(p, v));

        /// <summary>Box with rounded edges/corners of radius r (seg = segments per quarter circle).</summary>
        public void RoundedBox(Material m, Vector3 center, Vector3 size, float r, int seg = 3)
        {
            Vector3 h = size * 0.5f;
            r = Mathf.Min(r, Mathf.Min(h.x, Mathf.Min(h.y, h.z)) * 0.999f);
            if (r <= 1e-4f) { Box(m, center, size); return; }
            Vector3 hi = h - Vector3.one * r;
            var s = Sub(m);
            foreach (var n in new[] { Vector3.right, Vector3.left, Vector3.up, Vector3.down, Vector3.forward, Vector3.back })
            {
                FaceAxes(n, out var u, out var v);
                float hn = Mathf.Abs(Vector3.Dot(h, n));
                float[] su = Samples(Mathf.Abs(Vector3.Dot(h, u)), r, seg), sv = Samples(Mathf.Abs(Vector3.Dot(h, v)), r, seg);
                int baseIdx = verts.Count;
                var local = new Vector3[su.Length * sv.Length];
                for (int j = 0; j < sv.Length; j++)
                    for (int i = 0; i < su.Length; i++)
                    {
                        Vector3 p = n * hn + u * su[i] + v * sv[j];
                        Vector3 inner = new Vector3(Mathf.Clamp(p.x, -hi.x, hi.x), Mathf.Clamp(p.y, -hi.y, hi.y), Mathf.Clamp(p.z, -hi.z, hi.z));
                        Vector3 d = p - inner; Vector3 dir = d.sqrMagnitude > 1e-12f ? d.normalized : n;
                        Vector3 q = center + inner + dir * r;
                        local[j * su.Length + i] = q;
                        V(q, dir, UV(center + p, u, v));
                    }
                for (int j = 0; j < sv.Length - 1; j++)
                    for (int i = 0; i < su.Length - 1; i++)
                    {
                        int a = j * su.Length + i, b = a + su.Length, c = b + 1, d = a + 1;
                        Tri(s, baseIdx + a, baseIdx + b, baseIdx + c, local[a], local[b], local[c], n);
                        Tri(s, baseIdx + a, baseIdx + c, baseIdx + d, local[a], local[c], local[d], n);
                    }
            }
        }

        static float[] Samples(float half, float r, int seg)
        {
            var l = new List<float>();
            for (int k = 0; k <= seg; k++) l.Add(-half + r * (1f - Mathf.Cos(k * Mathf.PI * 0.5f / seg)));
            for (int k = seg; k >= 0; k--) l.Add(half - r * (1f - Mathf.Cos(k * Mathf.PI * 0.5f / seg)));
            return l.ToArray();
        }

        /// <summary>Cylinder (or cone when rb != ra) from a to b.</summary>
        public void Cylinder(Material m, Vector3 a, Vector3 b, float ra, float rb = -1f, int sides = 16, bool capA = true, bool capB = true)
        {
            if (rb < 0) rb = ra;
            Vector3 axis = (b - a); float len = axis.magnitude; axis /= len;
            Vector3 e1 = Vector3.Cross(axis, Mathf.Abs(axis.y) < 0.9f ? Vector3.up : Vector3.right).normalized;
            Vector3 e2 = Vector3.Cross(axis, e1);
            var s = Sub(m);
            int baseIdx = verts.Count;
            var pos = new List<Vector3>();
            for (int i = 0; i <= sides; i++)
            {
                float t = i * Mathf.PI * 2f / sides;
                Vector3 dir = e1 * Mathf.Cos(t) + e2 * Mathf.Sin(t);
                float circ = t * (ra + rb) * 0.5f;
                Vector3 pa = a + dir * ra, pb = b + dir * rb;
                V(pa, dir, new Vector2(circ, 0)); V(pb, dir, new Vector2(circ, len));
                pos.Add(pa); pos.Add(pb);
            }
            for (int i = 0; i < sides; i++)
            {
                int i0 = i * 2, i1 = i * 2 + 1, i2 = i * 2 + 3, i3 = i * 2 + 2;
                Vector3 mid = (pos[i0] + pos[i2]) * 0.5f - (a + b) * 0.5f;
                Tri(s, baseIdx + i0, baseIdx + i1, baseIdx + i2, pos[i0], pos[i1], pos[i2], mid);
                Tri(s, baseIdx + i0, baseIdx + i2, baseIdx + i3, pos[i0], pos[i2], pos[i3], mid);
            }
            if (capA) Disc(s, a, -axis, e1, e2, ra, sides);
            if (capB) Disc(s, b, axis, e1, e2, rb, sides);
        }

        void Disc(List<int> s, Vector3 c, Vector3 n, Vector3 e1, Vector3 e2, float r, int sides)
        {
            int ci = V(c, n, Vector2.zero);
            var ring = new int[sides + 1]; var rp = new Vector3[sides + 1];
            for (int i = 0; i <= sides; i++)
            {
                float t = i * Mathf.PI * 2f / sides;
                rp[i] = c + (e1 * Mathf.Cos(t) + e2 * Mathf.Sin(t)) * r;
                ring[i] = V(rp[i], n, new Vector2(Mathf.Cos(t) * r, Mathf.Sin(t) * r));
            }
            for (int i = 0; i < sides; i++) Tri(s, ci, ring[i], ring[i + 1], c, rp[i], rp[i + 1], n);
        }

        public void Sphere(Material m, Vector3 c, float r, int seg = 10)
        {
            var s = Sub(m);
            int baseIdx = verts.Count; int cols = seg * 2;
            var p = new List<Vector3>();
            for (int j = 0; j <= seg; j++)
                for (int i = 0; i <= cols; i++)
                {
                    float th = j * Mathf.PI / seg, ph = i * Mathf.PI * 2f / cols;
                    Vector3 d = new Vector3(Mathf.Sin(th) * Mathf.Cos(ph), Mathf.Cos(th), Mathf.Sin(th) * Mathf.Sin(ph));
                    p.Add(c + d * r); V(c + d * r, d, new Vector2(ph * r, th * r));
                }
            for (int j = 0; j < seg; j++)
                for (int i = 0; i < cols; i++)
                {
                    int a = j * (cols + 1) + i, b = a + cols + 1, cc = b + 1, d = a + 1;
                    Vector3 f = (p[a] + p[cc]) * 0.5f - c;
                    Tri(s, baseIdx + a, baseIdx + b, baseIdx + cc, p[a], p[b], p[cc], f);
                    Tri(s, baseIdx + a, baseIdx + cc, baseIdx + d, p[a], p[cc], p[d], f);
                }
        }

        /// <summary>Free surface from a (nu+1) x (nv+1) grid of points; optional back side.</summary>
        public void Surface(Material m, int nu, int nv, Func<int, int, Vector3> pos, Func<int, int, Vector2> uv, Vector3 facing, bool doubleSided)
        {
            for (int side = 0; side < (doubleSided ? 2 : 1); side++)
            {
                var s = Sub(m);
                Vector3 f = side == 0 ? facing : -facing;
                int baseIdx = verts.Count;
                var p = new Vector3[(nu + 1) * (nv + 1)];
                for (int j = 0; j <= nv; j++) for (int i = 0; i <= nu; i++) p[j * (nu + 1) + i] = pos(i, j);
                for (int j = 0; j <= nv; j++)
                    for (int i = 0; i <= nu; i++)
                    {
                        Vector3 du = p[j * (nu + 1) + Mathf.Min(i + 1, nu)] - p[j * (nu + 1) + Mathf.Max(i - 1, 0)];
                        Vector3 dv = p[Mathf.Min(j + 1, nv) * (nu + 1) + i] - p[Mathf.Max(j - 1, 0) * (nu + 1) + i];
                        Vector3 n = Vector3.Cross(du, dv).normalized;
                        if (Vector3.Dot(n, f) < 0) n = -n;
                        V(p[j * (nu + 1) + i], n, uv(i, j));
                    }
                for (int j = 0; j < nv; j++)
                    for (int i = 0; i < nu; i++)
                    {
                        int a = j * (nu + 1) + i, b = a + nu + 1, c = b + 1, d = a + 1;
                        Vector3 fn = norms[baseIdx + a];
                        Tri(s, baseIdx + a, baseIdx + b, baseIdx + c, p[a], p[b], p[c], Xf.inverse.MultiplyVector(fn));
                        Tri(s, baseIdx + a, baseIdx + c, baseIdx + d, p[a], p[c], p[d], Xf.inverse.MultiplyVector(fn));
                    }
            }
        }

        public Mesh ToMesh(string name, out Material[] materials)
        {
            var mesh = new Mesh { name = name };
            if (verts.Count > 65000) mesh.indexFormat = IndexFormat.UInt32;
            mesh.SetVertices(verts); mesh.SetNormals(norms); mesh.SetUVs(0, uvs);
            mesh.subMeshCount = subs.Count;
            for (int i = 0; i < subs.Count; i++) mesh.SetTriangles(subs[i], i);
            mesh.RecalculateBounds();
            mesh.RecalculateTangents();
            materials = mats.ToArray();
            return mesh;
        }
    }
}
