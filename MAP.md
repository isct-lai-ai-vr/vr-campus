# 大岡山キャンパス｜交互地图

浏览器入口是 vr-campus/index.html。使用静态 HTTP 服务打开，不要直接双击项目首页。主地图不依赖 Unity 编辑器。手机默认加载 2D，进入 3D 时才下载三维查看器和模型。

## 运行

在 vr-campus 目录运行下列命令任选一条。使用已有的同端口服务时无需重复启动。

```sh
python -m http.server 8765 --bind 127.0.0.1
node serve-local.cjs
```

在电脑访问 http://127.0.0.1:8765/ 。手机需要能访问的静态网站地址。本机回环地址仅限同一台电脑，直接上传时请保持目录结构，确保 HTML、JS、CSS、GLB、FBX、贴图和 WebGL 构建文件一并发布。未在此次修改中发布网站。

## 使用

- 搜索日文名称、部分中文别名或英文名称。点击设施查看详情。全施設覆盖 84 条记录，包含西1号馆前楼梯、主运动场、正门、绿丘、跨线桥、7 个展示目的地和 72 个有名称的楼栋轮廓。
- 2D 北向上。拖动平移，双指捏合或滚轮缩放。3D 下触摸单指平移，双指旋转缩放。鼠标左键旋转、右键平移。电脑按 / 搜索，Esc 收起详情。
- 选择「正門からの経路」查看从正门到设施附近路网节点的参考距离。楼栋入口、通行权限、施工封路和完整无障碍信息尚未核实。橙色路线段表示已标记的楼梯。没有标出楼梯不代表无台阶。缺少可连通节点时不画路线。
- 六个 Three.js 展示页支持触摸移动与转向。协作室沿用 Unity WebGL，使用原有控制方式。

## 数据与维护

- viewer/locations.js 记录展示地点与模型变换。viewer/plan.js 负责平面图。viewer/campus-map.js 负责三维场景。viewer/explore.js 连接搜索、视角、详情与路线。
- viewer/paths.js 根据 plateau/campus-map-data.js 的校园道路共享节点构图。道路按双向处理，边权为水平米制长度。只连接坐标相同的节点，避免把上下层道路的投影交叉当作平交口。
- viewer/footprints.js 是六个模型在 3 米以上的俯视投影，近似屋顶轮廓。其余建筑沿用地图数据。更新 Unity 几何数据后，在 vr-campus 根目录运行 node build-footprints.cjs，同步更新 viewer/locations.js 中的定位参数。
- 位置数据来自既有 OpenStreetMap 与 PLATEAU 处理结果。几何与路径不是实地测量成果。使用前核对现场标识。

交互地图校准资料见下文。

## 正门及西侧运动场校准

- 位置参照 [东京科学大学大冈山校区地图](https://www.isct.ac.jp/ja/001/about/campuses-and-offices/ookayama)、[国土地理院全国最新照片](https://maps.gsi.go.jp/#18/35.60688/139.68504/&base=seamlessphoto&ls=seamlessphoto&disp=1) 与 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)（ODbL）。航拍图只用于目视比对，部分影像早于校园改造。
- 正门使用 [OSM 人行门节点](https://www.openstreetmap.org/node/12959181270)，北纬 35.6068826、东经 139.6850430。东南约 13 米另有[车辆入口](https://www.openstreetmap.org/node/12943192748)。路径从人行门算起，原校内交叉点仍在路网中。
- [百年纪念馆](https://www.openstreetmap.org/way/114266747)及[主运动场](https://www.openstreetmap.org/way/188121304)沿用已比对的多边形，定位点取面积重心。路线仅到博物馆东南侧步道和运动场东侧步道。馆舍仍为简化体块。球场内部约 64 × 102 米、偏转约 6° 的标线按影像估绘。
- [跨线桥](https://www.openstreetmap.org/way/28013458)使用桥段端点。2D 虚线表示目黑线和大井町线靠近车站的首段地下线路，来源为 OSM ways 24475097、384975451、894766169、894766170。列车按大井町线 way 139546598 逐车厢采样，隧道口外观和高程仍属示意。
- 本次更新针对 vr-campus 浏览器地图。viewer/alignment.js 统一维护本轮校准参数。


## 西1号馆前楼梯

使用 #west-steps 打开三维近景。平面位置参考 OpenStreetMap ways 85970071、1399148363、1399148362。路网和校园游记可确认高低方向，模型中约 4.4 米的高差、级数与栏杆尺寸为估算，未实测。正门路线止于上方平台。

