// Picture quality follows the device. `modest` (preview-map.js) decides once what is loaded;
// here the sharpness and the reach of small things follow the measured frame rate.
// Tools/preview.mjs inserts this file into Preview/index.html. ?quality=high / low fixes it.
const sharpest=Math.min(2,devicePixelRatio||1)
const grades=[sharpest,Math.min(sharpest,1.5),Math.min(sharpest,1)].filter((v,i,a)=>a.indexOf(v)===i).map(ratio=>({ratio,reach:1}))
grades.push({ratio:Math.min(sharpest,1)*.8,reach:.7},{ratio:Math.min(sharpest,1)*.62,reach:.45})
const wanted=new URLSearchParams(location.search).get('quality')
let grade=-1,ceiling=0,spent=0,calm=0,slow=0,patience=40,resting=2500,limit=40,before=0
const paces=[]
function setGrade(k){
 grade=k;r.setPixelRatio(grades[k].ratio);common.reach=grades[k].reach
 paces.length=spent=calm=slow=0;resting=700;dirty=true
}
// Chips that share the memory of the processor start at plain resolution and work their way up.
const start=wanted==='low'?grades.length-1:wanted==='high'?0:modest||/Intel|Vega|Radeon\(TM\) Graphics|Mali|Adreno|Apple GPU/i.test(chip)?grades.length-3:0
setGrade(start);resting=2500
// Below `limit` frames per second the picture gets one grade simpler. After eight smooth seconds it gets
// one grade finer, but a grade that was too slow is only tried again after a long smooth time.
// A screen that shows only 30 frames (battery saver) does not get faster with a simpler picture:
// then 30 counts as smooth.
function adapt(ms){
 if(wanted==='low'||wanted==='high'||document.hidden||ms>1000)return
 if(resting>0){resting-=ms;return}
 paces.push(ms);spent+=ms
 if(spent<1500)return
 // without the slowest tenth: a place seen for the first time stalls for a few frames
 paces.sort((a,b)=>a-b).length-=paces.length*.1|0
 const rate=paces.length*1000/paces.reduce((a,b)=>a+b,0);paces.length=spent=0
 const capped=before&&rate>27&&rate<31&&rate<before*1.1;before=0
 if(capped){limit=24;ceiling=0;setGrade(grade-1)}
 else if(rate<limit){calm=0;if(++slow>1&&grade<grades.length-1){ceiling=grade+1;patience=Math.min(640,patience*2);before=rate;setGrade(grade+1)}}
 else if(slow=0,rate<limit*1.2)calm=0
 else if(++calm>=(grade>ceiling?5:patience)&&grade>0){ceiling=Math.min(ceiling,grade-1);setGrade(grade-1)}
}
