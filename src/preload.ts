/**
 * Preload 脚本 - 核心指纹掩盖逻辑
 *
 * contextIsolation: true 时，preload 运行在隔离上下文中，
 * 无法直接修改页面的 navigator/screen 等全局对象。
 * 必须通过 webFrame.executeJavaScript 将代码注入到页面主世界。
 */
import { ipcRenderer, webFrame } from 'electron';

interface PreloadFingerprintConfig {
  userAgent: string;
  platform: string;
  hardwareConcurrency: number;
  deviceMemory: number;
  maxTouchPoints: number;
  languages: string[];
  vendor: string;
  canvas: { noise: boolean; noiseFactor: number };
  webgl: { vendor: string; renderer: string };
  screen: { width: number; height: number; colorDepth: number };
}

/**
 * 生成要注入到页面主世界的 JavaScript 代码字符串
 */
function buildInjectionScript(config: PreloadFingerprintConfig): string {
  // 将配置序列化为 JSON，在注入代码中使用
  const cfgJson = JSON.stringify(config);

  return `(function() {
  'use strict';
  const __cfg = ${cfgJson};

  // ============================================================
  // 1. Navigator 属性掩盖
  // ============================================================
  Object.defineProperty(navigator, 'userAgent', { get: () => __cfg.userAgent });
  Object.defineProperty(navigator, 'platform', { get: () => __cfg.platform });
  Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => __cfg.hardwareConcurrency });
  Object.defineProperty(navigator, 'deviceMemory', { get: () => __cfg.deviceMemory });
  Object.defineProperty(navigator, 'maxTouchPoints', { get: () => __cfg.maxTouchPoints });
  Object.defineProperty(navigator, 'languages', { get: () => Object.freeze(__cfg.languages.slice()) });
  Object.defineProperty(navigator, 'vendor', { get: () => __cfg.vendor });

  // ============================================================
  // 2. Canvas 指纹噪声注入（防止显卡指纹追踪）
  // ============================================================
  if (__cfg.canvas.noise) {
    var _origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function() {
      var ctx = this.getContext('2d');
      if (ctx) {
        var imgData = ctx.getImageData(0, 0, this.width, this.height);
        var d = imgData.data;
        for (var i = 0; i < d.length; i += 4) {
          d[i] = (d[i] + ((Math.random() - 0.5) * 2 * __cfg.canvas.noiseFactor)) | 0;
        }
        ctx.putImageData(imgData, 0, 0);
      }
      return _origToDataURL.apply(this, arguments);
    };

    var _origGetImageData = CanvasRenderingContext2D.prototype.getImageData;
    CanvasRenderingContext2D.prototype.getImageData = function() {
      var imgData = _origGetImageData.apply(this, arguments);
      var d = imgData.data;
      for (var i = 0; i < d.length; i += 4) {
        d[i] = (d[i] + ((Math.random() - 0.5) * 2 * __cfg.canvas.noiseFactor)) | 0;
      }
      return imgData;
    };
  }

  // ============================================================
  // 3. WebGL 指纹掩盖
  // ============================================================
  var _origGetParam = WebGLRenderingContext.prototype.getParameter;
  WebGLRenderingContext.prototype.getParameter = function(pname) {
    var dbg = this.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      if (pname === dbg.UNMASKED_VENDOR_WEBGL) return __cfg.webgl.vendor;
      if (pname === dbg.UNMASKED_RENDERER_WEBGL) return __cfg.webgl.renderer;
    }
    return _origGetParam.call(this, pname);
  };

  // ============================================================
  // 4. Screen 属性掩盖
  // ============================================================
  Object.defineProperty(screen, 'width', { get: () => __cfg.screen.width });
  Object.defineProperty(screen, 'height', { get: () => __cfg.screen.height });
  Object.defineProperty(screen, 'colorDepth', { get: () => __cfg.screen.colorDepth });
  Object.defineProperty(screen, 'availWidth', { get: () => __cfg.screen.width });
  Object.defineProperty(screen, 'availHeight', { get: () => __cfg.screen.height - 40 });

  console.log('[CloakBrowser] 指纹掩盖已注入到页面主世界');
})();`;
}

// ============================================================
// 启动：从主进程获取指纹配置，注入到页面主世界
// ============================================================
(async () => {
  try {
    const config: PreloadFingerprintConfig =
      await ipcRenderer.invoke('get-fingerprint-config');

    // 注入到页面的主世界（非隔离上下文），使页面 JS 读取到的是伪造值
    webFrame.executeJavaScript(buildInjectionScript(config));

    console.log('[Preload] 指纹注入脚本已发送到主世界');
  } catch (err) {
    console.error('[Preload] 无法获取指纹配置:', err);
  }
})();
