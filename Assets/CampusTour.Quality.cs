using UnityEngine;

// 軽量モード（低性能端末向け）
// 起動時: ?quality=low|high → 保存済みの選択 → 端末情報（モバイル・メモリ・コア数）で判定。
// 選択がない場合は、起動 3 秒後から 5 秒間の平均 FPS が 24 未満なら自動で軽量モードへ切り替える。
public partial class CampusTour
{
    bool lowPower,qualityChosen,probed;
    float probeDelay=3,probeTime;
    int probeFrames;
    int defaultAA,defaultLOD;
    ShadowQuality defaultShadows;
    string notice;
    float noticeUntil;
    const float LowFar=700;
    const float PeopleRange=140;
    int DropCount=>lowPower?800:2400;

    void InitQuality(){
        defaultAA=QualitySettings.antiAliasing;
        defaultShadows=QualitySettings.shadows;
        defaultLOD=Shader.globalMaximumLOD;
        int pref=CampusDevice.Preference();
        qualityChosen=pref>=0;
        SetLowPower(qualityChosen?pref==1:CampusDevice.LowEndHint(),false);
    }

    void SetLowPower(bool low,bool remember){
        lowPower=low;
        if(remember){qualityChosen=true;CampusDevice.Remember(low);}
        CampusDevice.ApplyResolution(low);
        // シェーダーは LOD 100 の Lambert 版へ切り替わる（Solid/Glass.shader 参照）
        Shader.globalMaximumLOD=low?150:defaultLOD;
        QualitySettings.shadows=low?ShadowQuality.Disable:defaultShadows;
        QualitySettings.antiAliasing=low?0:defaultAA;
        if(sunlight)sunlight.shadows=low?LightShadows.None:LightShadows.Soft;
        GetComponent<Camera>().farClipPlane=low?LowFar:1450;
        Application.targetFrameRate=low?30:-1;
        if(precipitation)Weather(weather);
        if(verts!=null){
            for(int i=DropCount*4;i<verts.Length;i++)verts[i]=Vector3.zero;
            drops.vertices=verts;
        }
        if(!low&&actors!=null)
            foreach(var a in actors)if(!a.gameObject.activeSelf)a.gameObject.SetActive(true);
    }

    void ProbePerformance(){
        if(probed||qualityChosen||lowPower)return;
        float dt=Mathf.Min(Time.unscaledDeltaTime,.25f); // タブ非表示などの長い停止は計測しない
        if(probeDelay>0){probeDelay-=dt;return;}
        probeTime+=dt;probeFrames++;
        if(probeTime<5)return;
        probed=true;
        if(probeFrames/probeTime<24){
            SetLowPower(true,false);
            Notify("動作が重いため軽量モードに切り替えました（右上「画質」で変更可）");
        }
    }

    void Notify(string text){notice=text;noticeUntil=Time.unscaledTime+6;}

    void DrawNotice(){
        if(string.IsNullOrEmpty(notice)||Time.unscaledTime>noticeUntil)return;
        var saved=GUI.matrix;
        float s=Mathf.Min(UiPixel(),Screen.width/520f);
        GUI.matrix=Matrix4x4.Scale(new Vector3(s,s,1));
        float w=Screen.width/s;
        var r=new Rect(w/2-240,Screen.height/s*.5f-20,480,40);
        GUI.Box(r,"");
        GUI.Label(r,notice,new GUIStyle(GUI.skin.label){alignment=TextAnchor.MiddleCenter,wordWrap=true});
        GUI.matrix=saved;
    }
}
