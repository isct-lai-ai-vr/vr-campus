using UnityEngine;
#if UNITY_WEBGL && !UNITY_EDITOR
using System.Runtime.InteropServices;
#endif

// ブラウザ側の端末情報（Plugins/WebGL/CampusDevice.jslib）。エディタ・他プラットフォームでは Unity の情報で代替。
public static class CampusDevice
{
    const string Key="ookayama.quality";
#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] static extern int CampusDevice_Preference();
    [DllImport("__Internal")] static extern int CampusDevice_LowEndHint();
    [DllImport("__Internal")] static extern int CampusDevice_IsTouch();
    [DllImport("__Internal")] static extern void CampusDevice_Remember(int low);
    [DllImport("__Internal")] static extern void CampusDevice_ApplyResolution(int low);
    [DllImport("__Internal")] static extern float CampusDevice_PixelRatio();
#endif

    /// <summary>-1: 未選択, 0: 標準, 1: 軽量</summary>
    public static int Preference(){
#if UNITY_WEBGL && !UNITY_EDITOR
        return CampusDevice_Preference();
#else
        return PlayerPrefs.GetInt(Key,-1);
#endif
    }

    public static bool LowEndHint(){
#if UNITY_WEBGL && !UNITY_EDITOR
        return CampusDevice_LowEndHint()!=0;
#else
        return Application.isMobilePlatform||SystemInfo.systemMemorySize<4096||SystemInfo.graphicsMemorySize<1024;
#endif
    }

    public static bool IsTouchDevice(){
#if UNITY_WEBGL && !UNITY_EDITOR
        return CampusDevice_IsTouch()!=0;
#else
        return Application.isMobilePlatform;
#endif
    }

    public static void Remember(bool low){
#if UNITY_WEBGL && !UNITY_EDITOR
        CampusDevice_Remember(low?1:0);
#else
        PlayerPrefs.SetInt(Key,low?1:0);PlayerPrefs.Save();
#endif
    }

    /// <summary>WebGL: 軽量時はキャンバスの解像度を CSS ピクセル等倍に下げる</summary>
    public static void ApplyResolution(bool low){
#if UNITY_WEBGL && !UNITY_EDITOR
        CampusDevice_ApplyResolution(low?1:0);
#endif
    }

    /// <summary>画面ピクセル / CSS ピクセル（UI の大きさの基準）</summary>
    public static float PixelRatio(){
#if UNITY_WEBGL && !UNITY_EDITOR
        return CampusDevice_PixelRatio();
#else
        if(Screen.dpi<=0)return 1;
        return Screen.dpi/(Application.isMobilePlatform?160f:96f);
#endif
    }
}
