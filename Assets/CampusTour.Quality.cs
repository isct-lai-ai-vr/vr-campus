using UnityEngine;

// 画質の自動調整
// 起動時: ?quality=low|high → 保存済みの選択 → 端末情報（モバイル・メモリ・コア数）で判定。
// 選択がない場合は、実行中の平均 FPS に合わせて段階（grade）を上げ下げする。
//   0 標準 / 1 標準・解像度等倍 / 2 軽量 / 3 軽量・解像度 0.75 倍
public partial class CampusTour
{
    bool lowPower,qualityChosen;
    int grade,smooth,slow;
    readonly System.Collections.Generic.List<float> times=new System.Collections.Generic.List<float>();
    bool sharpTried;             // 段階 0 で一度重くなった端末は 0 に戻さない
    float probeDelay=5,probeTime;
    int defaultAA,defaultLOD;
    ShadowQuality defaultShadows;
    string notice;
    float noticeUntil;
    const float LowFar=900;      // 軽量モードでキャンパスの部品を描く距離（街並みと空は常に描く）
    const float PeopleRange=140;
    int DropCount=>lowPower?800:2400;

    void InitQuality(){
        defaultAA=QualitySettings.antiAliasing;
        defaultShadows=QualitySettings.shadows;
        defaultLOD=Shader.globalMaximumLOD;
        int pref=CampusDevice.Preference();
        qualityChosen=pref>=0;
        SetGrade((qualityChosen?pref==1:CampusDevice.LowEndHint())?2:0);
    }

    // 「画質」ボタン: 選んだ画質に固定する
    void SetLowPower(bool low){
        qualityChosen=true;CampusDevice.Remember(low);
        SetGrade(low?2:0);
    }

    void SetGrade(int g){
        grade=g;smooth=slow=0;
        bool low=lowPower=g>=2;
        CampusDevice.ApplyResolution(g==0?2:g==3?.75f:1);
        // シェーダーは LOD 100 の Lambert 版へ切り替わる（Solid/Glass.shader 参照）
        Shader.globalMaximumLOD=low?150:defaultLOD;
        // 建物や木の影は SunShadows の 1 枚の絵なので、どの段階でも出る
        QualitySettings.shadows=low?ShadowQuality.Disable:defaultShadows;
        QualitySettings.antiAliasing=g>0?0:defaultAA;
        if(sunlight)sunlight.shadows=low?LightShadows.None:LightShadows.Soft;
        var view=GetComponent<Camera>();var reach=view.layerCullDistances;
        reach[0]=low?LowFar:0;view.layerCullDistances=reach;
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
        if(qualityChosen)return;
        float dt=Time.unscaledDeltaTime;
        if(dt>1)return; // タブ非表示などの長い停止は計測しない
        if(probeDelay>0){probeDelay-=dt;return;}
        probeTime+=dt;times.Add(dt);
        if(probeTime<3)return;
        // 中央値で比べる（初めて見る場所ではシェーダーの準備で数フレームだけ止まることがある）
        times.Sort();
        float fps=1/Mathf.Max(.001f,times[times.Count/2]);
        probeTime=0;times.Clear();
        if(fps>=(lowPower?20:28))slow=0;     // 軽量は 30 FPS が上限
        if(grade<3&&fps<(lowPower?20:28)){
            if(++slow<2)return;              // 2 回続いたら下げる
            if(grade==0)sharpTried=true;
            SetGrade(grade+1);probeDelay=1;
            if(grade==2)Notify("動作が重いため軽量モードに切り替えました（右上「画質」で変更可）");
        }
        else if(fps<52)smooth=0;
        else if(++smooth>=4&&grade==1&&!sharpTried){SetGrade(0);probeDelay=1;}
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
