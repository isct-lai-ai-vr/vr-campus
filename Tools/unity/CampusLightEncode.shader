// Used by ExportCampus.cs to store the HDR lightmaps in 8 bits. Copy it next to that script.
Shader "Hidden/CampusLightEncode" {
 Properties { _MainTex ("Lightmap", 2D) = "black" {} }
 SubShader { ZTest Always ZWrite Off Cull Off
  Pass { CGPROGRAM
   #pragma vertex vert_img
   #pragma fragment frag
   #include "UnityCG.cginc"
   sampler2D _MainTex;
   fixed4 frag(v2f_img i):SV_Target { return fixed4(pow(saturate(tex2D(_MainTex,i.uv).rgb/4),1/2.2),1); }
  ENDCG }
 }
}
