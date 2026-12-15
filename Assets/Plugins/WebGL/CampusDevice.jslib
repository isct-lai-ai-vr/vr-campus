// 端末情報と軽量モードの保存（Assets/CampusDevice.cs から呼び出す）。
// 判定ロジックは WebGLTemplates/Campus/index.html と同じに保つこと。
mergeInto(LibraryManager.library, {
  CampusDevice_Preference: function () {
    try {
      var q = new URLSearchParams(location.search).get('quality');
      if (q === 'low') return 1;
      if (q === 'high') return 0;
      var s = localStorage.getItem('ookayama.quality');
      if (s === 'low') return 1;
      if (s === 'high') return 0;
    } catch (e) {}
    return -1;
  },
  CampusDevice_LowEndHint: function () {
    var n = navigator, ua = n.userAgent || '';
    var mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (n.maxTouchPoints > 1 && /Macintosh/.test(ua));
    var mem = n.deviceMemory || 0, cores = n.hardwareConcurrency || 0;
    return (mobile || (mem && mem <= 4) || (cores && cores <= 2)) ? 1 : 0;
  },
  CampusDevice_IsTouch: function () {
    var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    return ((navigator.maxTouchPoints > 0 || 'ontouchstart' in window) && coarse) ? 1 : 0;
  },
  CampusDevice_Remember: function (low) {
    try { localStorage.setItem('ookayama.quality', low ? 'low' : 'high'); } catch (e) {}
  },
  CampusDevice_ApplyResolution: function (low) {
    var dpr = window.devicePixelRatio || 1;
    Module.devicePixelRatio = low ? 1 : Math.min(dpr, 2);
  },
  CampusDevice_PixelRatio: function () {
    var c = Module.canvas;
    if (c && c.clientWidth) return c.width / c.clientWidth;
    return window.devicePixelRatio || 1;
  }
});
