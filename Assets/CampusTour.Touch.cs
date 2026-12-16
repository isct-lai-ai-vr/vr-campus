using System.Collections.Generic;
using UnityEngine;

// スマートフォン・タブレット向けタッチ操作
// 左下ドラッグ: 仮想スティックで移動 / その他の場所をドラッグ: 視点 / 右下ボタン: 上昇・下降・走る・徒歩⇔飛行・表示
public partial class CampusTour
{
    bool touchUI;
    // 前回描画した IMGUI パネルの範囲（画面ピクセル、左上原点）。ここで始まったタッチはカメラ操作に使わない
    readonly List<Rect> blocks=new List<Rect>();
    int stickId=-1,lookId=-1,swipeId=-1;
    Vector2 stickOrigin,stickPos,lookLast,swipeStart;
    Vector2 touchMove;
    int touchLift;
    bool touchRun;
    // 0 上昇, 1 下降, 2 走る, 3 徒歩/飛行, 4 表示切替
    readonly Rect[] pads=new Rect[5];
    readonly int[] padTouch={-1,-1,-1,-1,-1};
    Texture2D disc;
    const float LookSpeed=.3f;   // 度 / CSS px
    const float StickRadius=58;  // CSS px

    void InitDevice(){
        touchUI=CampusDevice.IsTouchDevice();
        if(touchUI)expanded=false; // 小さい画面ではマップを畳んでスティックの場所を空ける
        InitQuality();
    }

    float UiPixel(){ return Mathf.Clamp(CampusDevice.PixelRatio(),.5f,4); }
    float MenuScale(){ return Mathf.Min(UiPixel(),Screen.width/550f,Screen.height/505f); }

    void Block(Rect r){
        if(Event.current.type!=EventType.Repaint)return;
        var m=GUI.matrix;
        blocks.Add(new Rect(r.x*m.m00+m.m03,r.y*m.m11+m.m13,r.width*m.m00,r.height*m.m11));
    }
    bool OverUI(Vector2 g){
        foreach(var r in blocks)if(r.Contains(g))return true;
        return false;
    }
    static Vector2 GuiPoint(Touch t){ return new Vector2(t.position.x,Screen.height-t.position.y); }

    void LayoutPads(){
        float px=UiPixel(),s=54*px,gap=12*px,m=16*px;
        float bottom=Screen.height-m-(show?36*MenuScale():0);
        float xr=Screen.width-m-s,xl=xr-gap-s;
        pads[0]=new Rect(xr,bottom-2*s-gap,s,s);
        pads[1]=new Rect(xr,bottom-s,s,s);
        pads[2]=new Rect(xl,bottom-s,s,s);
        pads[3]=new Rect(xl,bottom-2*s-gap,s,s);
        pads[4]=new Rect(xr,bottom-3*s-2*gap,s,s);
    }
    bool PadVisible(int i){ return i>1||flying; }
    int PadAt(Vector2 g){
        for(int i=0;i<pads.Length;i++)if(PadVisible(i)&&pads[i].Contains(g))return i;
        return -1;
    }
    void ReleaseTouches(){
        stickId=lookId=swipeId=-1;
        for(int i=0;i<padTouch.Length;i++)padTouch[i]=-1;
    }

    void ReadTouches(){
        touchMove=Vector2.zero;touchLift=0;
        if(Input.touchCount==0){ReleaseTouches();return;}
        if(!touchUI){touchUI=true;expanded=false;}
        LayoutPads();
        float px=UiPixel();
        for(int n=0;n<Input.touchCount;n++){
            var t=Input.GetTouch(n);
            var g=GuiPoint(t);
            switch(t.phase){
            case TouchPhase.Began:{
                int pad=PadAt(g);
                if(pad>=0){
                    padTouch[pad]=t.fingerId;
                    if(pad==2)touchRun=!touchRun;
                    else if(pad==3)ToggleWalk();
                    else if(pad==4)show=!show;
                    break;
                }
                if(OverUI(g))break;
                if(stickId<0&&g.x<Screen.width*.45f&&g.y>Screen.height*.3f){
                    float r=StickRadius*px;
                    stickId=t.fingerId;
                    stickOrigin=new Vector2(Mathf.Max(g.x,r),Mathf.Min(g.y,Screen.height-r));
                    stickPos=g;
                }else if(lookId<0){lookId=t.fingerId;lookLast=g;}
                break;
            }
            case TouchPhase.Moved:
            case TouchPhase.Stationary:
                if(t.fingerId==stickId)stickPos=g;
                else if(t.fingerId==lookId){
                    var d=(g-lookLast)/px;lookLast=g;
                    yaw+=d.x*LookSpeed;
                    pitch=Mathf.Clamp(pitch+d.y*LookSpeed,-86,86);
                }
                break;
            default:
                if(t.fingerId==stickId)stickId=-1;
                if(t.fingerId==lookId)lookId=-1;
                for(int i=0;i<padTouch.Length;i++)if(padTouch[i]==t.fingerId)padTouch[i]=-1;
                break;
            }
        }
        if(flying){
            if(padTouch[0]>=0)touchLift++;
            if(padTouch[1]>=0)touchLift--;
        }
        if(stickId>=0){
            var v=(stickPos-stickOrigin)/(StickRadius*px);
            if(v.magnitude<.12f)v=Vector2.zero;
            v=Vector2.ClampMagnitude(v,1);
            touchMove=new Vector2(v.x,-v.y);
        }
    }

    // プレゼン中: 左右スワイプでページ送り。処理したら true
    bool TourSwipe(){
        if(Input.touchCount==0){swipeId=-1;return false;}
        touchUI=true;
        for(int n=0;n<Input.touchCount;n++){
            var t=Input.GetTouch(n);var g=GuiPoint(t);
            if(t.phase==TouchPhase.Began&&swipeId<0&&!OverUI(g)){swipeId=t.fingerId;swipeStart=g;}
            else if((t.phase==TouchPhase.Ended||t.phase==TouchPhase.Canceled)&&t.fingerId==swipeId){
                swipeId=-1;
                var d=g-swipeStart;
                if(t.phase==TouchPhase.Ended&&Mathf.Abs(d.x)>70*UiPixel()&&Mathf.Abs(d.x)>1.5f*Mathf.Abs(d.y)){
                    autoPlay=false;ShowSlide(slideIndex+(d.x<0?1:-1));
                    return true;
                }
            }
        }
        return false;
    }

    Texture2D Disc(){
        if(disc)return disc;
        const int size=96;
        disc=new Texture2D(size,size,TextureFormat.RGBA32,false){wrapMode=TextureWrapMode.Clamp};
        var pixels=new Color32[size*size];
        float c=(size-1)*.5f;
        for(int y=0;y<size;y++)for(int x=0;x<size;x++){
            float d=Mathf.Sqrt((x-c)*(x-c)+(y-c)*(y-c));
            pixels[y*size+x]=new Color32(255,255,255,(byte)(255*Mathf.Clamp01(c-d)));
        }
        disc.SetPixels32(pixels);disc.Apply();
        return disc;
    }

    void DrawTouchControls(){
        if(!touchUI||slideIndex>=0)return;
        LayoutPads();
        var saved=GUI.matrix;var before=GUI.color;
        GUI.matrix=Matrix4x4.identity;
        float px=UiPixel(),r=StickRadius*px;
        var tex=Disc();
        // 仮想スティック（触っていない時は既定位置にうっすら表示）
        Vector2 origin=stickId>=0?stickOrigin:new Vector2(16*px+r,pads[1].yMax-r);
        Vector2 knob=stickId>=0?origin+Vector2.ClampMagnitude(stickPos-origin,r):origin;
        GUI.color=new Color(1,1,1,stickId>=0?.32f:.18f);
        GUI.DrawTexture(new Rect(origin.x-r,origin.y-r,2*r,2*r),tex);
        GUI.color=new Color(ink.r,ink.g,ink.b,stickId>=0?.75f:.4f);
        float k=r*.45f;
        GUI.DrawTexture(new Rect(knob.x-k,knob.y-k,2*k,2*k),tex);
        // ボタン
        var style=new GUIStyle(GUI.skin.label){alignment=TextAnchor.MiddleCenter,fontSize=Mathf.RoundToInt(13*px),fontStyle=FontStyle.Bold,richText=false};
        string[] labels={"上昇","下降","走る",flying?"歩く":"飛ぶ",show?"隠す":"表示"};
        for(int i=0;i<pads.Length;i++){
            if(!PadVisible(i))continue;
            bool on=padTouch[i]>=0||(i==2&&touchRun);
            GUI.color=on?new Color(ink.r,ink.g,ink.b,.9f):new Color(1,1,1,.78f);
            GUI.DrawTexture(pads[i],tex);
            GUI.color=Color.white;
            style.normal.textColor=on?Color.white:ink;
            GUI.Label(pads[i],labels[i],style);
        }
        GUI.color=before;GUI.matrix=saved;
    }
}
