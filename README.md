# 大冈山校园 · Unity 6000.6.11f1

使用 Unity Hub 添加包含 Assets、Packages、ProjectSettings 的 OokayamaUnity 文件夹。建议将工程复制到本机非同步目录后打开，避免 Box 同步 Unity 的 Library 缓存。使用内置渲染管线和旧版 Input Manager。工程已包含场景数据，无需导入其他包。

浏览器可直接打开 Preview/index.html 漫游。该独立 Three.js 页面包含导出时的网格快照，修改 Unity 场景后不会自动同步。

## 开始

1. 在 Unity 打开 Assets/Scenes/Start.unity，按 Play。此入口场景在运行时创建模型，编辑状态只显示 Ookayama 根对象。
2. 如需在编辑状态移动、替换或检查楼栋，退出 Play，选择 Campus → Create editable campus。脚本新建并保存 Assets/Scenes/Ookayama.unity 和 CampusMeshes.asset。重复执行会自动更名保存。若要发布修改后的场景，在 Build Profiles 的场景列表中用新场景替换 Start。
3. Hierarchy 下 Landmarks 放六座详细建筑，Buildings 放按轮廓生成的校内楼栋，Landscape 放周边街区、交通、植被和地面。详细建筑的旋转和比例已写入网格，父节点保留米制位置。

## 漫游

- 0 回到中心区鸟瞰，1 至 6 依次查看本馆、70 周年纪念讲堂、大冈山图书馆、Taki Plaza、西 9 号馆、つばめテラス。
- G 从正门内侧步行，B 从樱花步道看本馆。右键拖动转向，WASD 移动，左 Shift 加速，Q/E 降低或升高飞行高度，F 切换步行和飞行，H 隐藏或显示菜单。在屋顶上空切换步行时可能回到正门。
- 桌面键鼠版，以室外为主。校内楼体具有碰撞，远景街区、植被和轨道仅供展示。未配置 XR、多人联机或室内导航。

## 范围与校准

以东经 139.683、北纬 35.6054 为原点，X 向东，Z 向北，1 单位为 1 米，y=0 为标高 34 m（正门・樱花大道一带）。参照[东京科学大学大冈山校区分区图及名录](https://www.isct.ac.jp/ja/001/about/campuses-and-offices/ookayama)核对中心区相对方位。校方中心区图北向朝下。地形取自国土地理院 5 m 数值标高，道路、铁路、地面覆盖取自 OpenStreetMap。校内 107 栋楼，其中 6 座为详细地标，其余按轮廓生成带窗格、楼层线和屋顶设备的外观，楼层数参考校方无障碍地图，颜色参考实拍照片，均为示意。周边 1296 个街区轮廓合批。未建室内。

Preview 中三张图片通过 Three.js 读取本工程相同的网格与颜色贴图渲染，光照和相机与 Unity 有差异。已执行 C# 静态编译及数据检查。本机 Unity 批处理报告没有有效许可证，未完成 Unity 导入、着色器编译、Play 模式、碰撞及构建验证。

## 数据维护

在工程根目录使用 Node.js 24 执行。普通运行无需 Node。重新生成会写入 Assets/Resources/Ookayama 和 Preview/index.html，已有的编辑场景需另行更新。

```
node Tools/fetch.mjs      # 可选：重新下载 OSM 与国土地理院标高，写入 Tools/data/
node Tools/build.mjs      # 地形、道路、铁路、地面、楼栋 → Geometry.bytes / Layout.json / Life.json / Deck.json
node Tools/preview.mjs    # 校园平面图 CampusMap.bytes 与网页预览
node Tools/verify.mjs
```

- build.mjs 以 V0.2（提交 5345be7）的数据为输入，可重复执行。六座地标、樱花大道、树木等保留原模型，按新地形整体升降；原平地、道路、绿地和简单拉伸的楼栋被替换。
- Tools/buildings.mjs 记录每栋楼的层数、立面类型和颜色，新增或修改楼栋外观改这里。Tools/terrain.mjs 中 ZONES 指定需要保持平整的手工场地（目前为正门至图书馆广场）。
- 网页预览从 V0.2 页面重建，几何数据以 gzip 内嵌（约 18 MB）。相机预设随地形高度自动换算。
- 六座地标模型来自团队 vr-campus/plateau/models 的六份 GLB。如需重新转换，见 Tools/legacy/README.md。
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，ODbL 1.0。标高：[国土地理院 標高タイル](https://maps.gsi.go.jp/development/ichiran.html#dem)（DEM5A，缺测处以 DEM10B 补）。周边建筑高度采用国土交通省 Project PLATEAU 2025 年度[目黑区](https://www.geospatial.jp/ckan/dataset/plateau-13110-meguro-ku-2025)与[大田区](https://www.geospatial.jp/ckan/dataset/plateau-13111-ota-ku-2025)。楼栋层数与外观参考[大岡山キャンパス バリアフリーマップ](https://www.ssc.titech.ac.jp/amap/home/ookayama/)的照片，照片未嵌入项目。

### 地形・道路・建筑重建（2026-12）

- 地形：5 m 网格的实测地面。正门、樱花大道、图书馆、Taki Plaza 一带约为 0 m，本馆前后约 -4 m，西 8・西 9・西 1・つばめテラス・运动场・北区约 -10 至 -12 m，石川台、绿丘方向回升。运动场、球场、池塘按 OSM 轮廓压平，吞川沿河道下切。
- 道路：按 OSM 类别和 width 设定宽度、颜色，tertiary 以上的干道加中心线；步道、台阶、自行车道单独着色。大井町线高架段带桥墩，目黑线地下段不显示。
- 楼栋：89 栋原拉伸楼按照片重建外观（窗格、窗台、楼层线、玻璃幕墙、金属百叶等），新增石川台 5 号馆、石川台 9 号馆；Annex 100/55 更名为东工大藏前会馆，Annex 76 为事务局 6 号馆。顺坡的一侧补基座。
- Unity：地面检测改为对 Terrain 网格射线检测（站在台阶、平台或屋顶上时取脚下最高处），取代原 West terrace 的手工坡度。地标视角加上 Layout 中各地标的 y。快捷位置按新地形调整高度。
- 以下各节记录的是 V0.2 时期的手工调整，其中「平地」「West terrace」「高差为视觉估算」等描述已由实测地形取代。

### 建筑外观更新

参考 https://www.youtube.com/watch?v=i4AkMO3SOY8 的百年纪念馆特写及教学楼屋顶，补充金属半圆挑檐、阶梯幕墙、女儿墙、设备间和部分光伏阵列。细节尺寸和设备位置为示意，原碰撞体保持不变。重新生成时请在 prepare.mjs 后、verify.mjs 前按顺序执行 node Tools/detail.cjs、node Tools/site.cjs、node Tools/west8.cjs、node Tools/relief.cjs、node Tools/districts.cjs、node Tools/facades.cjs、node Tools/entrance.cjs，勿对同一批数据重复执行。

### 2021 航拍对照更新

00:21 正门外道路与斑马线，01:45 樱花大道夏季树冠、铺装与中央导向带，02:49 西1号馆屋面，03:02 运动场，03:14 北3号馆外遮阳与铁路高架，03:27 北区实验楼屋顶。中央草坪局部缓坡在 Unity 中使用网格碰撞，网页仍为自由相机。坡高、桥墩、路宽和标线位置都是视觉估算。Preview 保留原有九处视角，左键转向、右键平移。


### 大岡山西8号館

建筑外观参考团队航拍约 02:55。东栋地上 10 层、西栋 11 层、仅三层连接，依据 https://www.ssc.titech.ac.jp/amap/home/ookayama/west/bldg8e_bldg8w/ 。原 Annex 102 占地改为连廊。层高、窗格和设备为近似，未建室内。在预览网址末尾加 #west8 后刷新可查看本楼。


### 本馆与西 8 号馆高差
本馆前与西 8 号馆三层采用同一地面基准，一层按模型两层层高下沉 8.24 米。地面碰撞取自 West terrace 网格。南侧道路和东 1、东 2 临路轮廓局部调整。地面、台阶、通路和退界均属模型估算。网页使用 #west8 或 #stairs 刷新查看上层入口方向或下层楼梯。重新生成后仍需单独更新网页快照。


### 大岡山各地区の歩行景観

参考 397246125-1-208.mp4 的 01:56、03:38、04:46、05:54、10:05 和 13:01，以及以下校方资料。

- [大岡山キャンパス](https://www.isct.ac.jp/ja/001/about/campuses-and-offices/ookayama)
- [各地区の坂とアクセス](https://www.ssc.titech.ac.jp/amap/home/ookayama/)
- [桜並木とウッドデッキ](https://g-www.jim.titech.ac.jp/public-relations/about/campus-maps/campus-highlights)
- [ELSI 研究棟](https://www.elsi.jp/about_elsi/overview/buildings/)

北区低地相对本馆低 5.6 米，绿丘高处相对北区高 3.2 米，均为视觉估算。新增立面、树木、坡岸与街具为示意，街具未独立配置碰撞。7 号馆底层开口用于衔接既有道路。既有西 8 号馆地势保留。
网页预览可在地址末尾追加 #midori、#green、#north、#slope、#south、#ishi、#passage，刷新进入对应区域。仍支持不带后缀的全景和原日语菜单。


### 西1号館・北1号館・北2号館・南7号館・南8号館
预览网址后加 #west1、#north12 或 #south78 并刷新查看。西1号馆两层及屋顶突出部参考校园实拍约 02:41。北区二到四楼连廊、南区五楼连廊仅表现外观，未开放室内通行。尺寸和窗格为估算。
[西1号館](https://www.ssc.titech.ac.jp/amap/home/ookayama/west/bldg1/) · [北1号館](https://www.ssc.titech.ac.jp/amap/home/ookayama/north/bldg1/) · [南7号館](https://www.ssc.titech.ac.jp/amap/home/ookayama/south/bldg7/)


### 正門・本館周辺・西8号館東側
参考 IMG_2262 至 IMG_2277。正门补充条石广场、引导砖和门卫室，百年纪念馆增加面板与护栏，西 8 号馆东侧补充玻璃幕墙、主楼梯和侧向下行楼梯。三层入口平台高于道路，局部高差和台阶尺寸来自照片估计。预览页使用 #gate、#west8、#lobby、#side8、#autumn 或 #hall 后刷新查看。照片未嵌入项目。

### 本館西側の配置
国土地理院「全国最新写真（シームレス）」 https://maps.gsi.go.jp/#18/35.60443/139.68378/&base=seamlessphoto 及 https://www.is.c.titech.ac.jp/ 、https://www.titech.ac.jp/student-support/pdf/291b645057380abe690f1daee153cdde.pdf 。以图上屋顶估算本馆外轮廓，非实测。保留门厅中轴，调整侧翼和进深。西侧通道裁除旧路面，桥下高差待测。运行 Tools/entrance.cjs 时以 facades.cjs 后的数据为输入。预览 #corridor 和 #westwalk。

### キャンパスマップ・天気・電車
左上平面图按 X [-255,225] Z [180,-260] 投影，点击标签或邻近区域切换。右上角晴れ・雨・雪。電車按钮仅切换观察位置。列车三节沿原轨道往返，非真实时刻表。Life.json 含轨道、车身、18 人路线和动作帧。CampusMap.bytes 为场景俯视 PNG。网页版快捷位置 #people、#run、#lawn、#train/snow，切换地址后刷新。Unity 侧 CampusTour 运行时加载资源。更新静态几何时请保留 Preview/index.html 内的交互模块。

### プレゼン・Science Tokyo
地图下方「プレゼンを開始」或网页 #tour 启动。方向键、空格翻页，Esc 结束。自動每页 10 秒。网页「編集」中可以调整镜头、保存图文或把当前编辑内容作为新页插入。支持 JPEG、PNG、WebP，每页一张，转为最长边 1600px 的 JPEG。数据仅保存于当前浏览器同源 IndexedDB。换设备或端口前请「書き出し」，重新打开时「読み込み」。Unity 播放 Assets/Resources/Ookayama/Deck.json，替换前备份，再用网页版导出的同名文件更新并重新构建。图标由用户提供，ScienceTokyo.bytes 为透明 PNG，蓝白主题使用 #2D3979 和 #758BBC。

### プレゼンのカメラ
「カメラ ON / OFF」切换镜头动画，自动翻页保持每页 10 秒。网页编辑器可按页选择 motion (auto, orbit, pan, push, still)。低于 12 米的环绕改为原地摇镜。远景切换在网页使用画面叠化，Unity 使用淡出淡入。网页手动拖动或滚轮可接管镜头并暂停自动播放。旧讲解稿未设置 motion 时自动选取镜头运动。

### スマートフォン・タブレット対応と軽量モード
WebGL 构建使用 Assets/WebGLTemplates/Campus（Player Settings → Resolution and Presentation → WebGL Template 选 Campus，已写入 ProjectSettings）。画布铺满窗口，禁止页面缩放和滚动，并且不再显示默认模板的移动端警告。

- 触屏：左下拖动为虚拟摇杆（推得越远走得越快），其余空白处拖动转视角。右下按钮依次为 上昇、下降（仅飞行时）、走る（切换加速）、歩く/飛ぶ、隠す/表示。在触屏设备上，地图默认折叠。プレゼン中左右滑动可翻页。界面按设备像素比放大。
- 軽量モード：右上「画質」可切换 標準/軽量。手动选择保存在浏览器 localStorage（ookayama.quality）。网址加 ?quality=low 或 ?quality=high 可强制指定。未选择时自动判断：手机、平板、内存 ≤4GB 或 CPU ≤2 核时以轻量模式启动；标准模式启动后，从第 3 秒起测 5 秒，若平均低于 24 FPS 自动切换并提示。
- 軽量模式的内容：渲染分辨率降为 CSS 像素等倍（标准模式最高 2 倍），关闭阴影和抗锯齿，Solid/Glass 换用 LOD 100 的 Lambert 子着色器，远裁剪 1450→700 m 并拉近雾，30 FPS 上限，140 m 外行人停用，雨雪粒子 2400→800。
- 相关文件：Assets/CampusTour.Touch.cs、Assets/CampusTour.Quality.cs、Assets/CampusDevice.cs、Assets/Plugins/WebGL/CampusDevice.jslib。jslib 与模板中的设备判断需保持一致。
- 未在 Unity 中编译和构建，也未在实机上测试。
