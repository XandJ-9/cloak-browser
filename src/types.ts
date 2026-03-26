/**
 * 指纹配置类型定义
 */

export interface CanvasConfig {
  noise: boolean;
  noiseFactor: number;
}

export interface WebGLConfig {
  vendor: string;
  renderer: string;
}

export interface ScreenConfig {
  width: number;
  height: number;
  colorDepth: number;
}

export interface FingerprintConfig {
  userAgent: string;
  platform: string;
  hardwareConcurrency: number;
  deviceMemory: number;
  maxTouchPoints: number;
  languages: string[];
  vendor: string;
  canvas: CanvasConfig;
  webgl: WebGLConfig;
  screen: ScreenConfig;
}
