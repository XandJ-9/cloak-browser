import { app } from 'electron';
import * as fs from 'fs';
import * as https from 'https';
import * as path from 'path';
import type { FingerprintConfig } from './types';

const CONFIG_FILENAME = 'fingerprint.json';
const DEFAULT_CONFIG_PATH = path.join(__dirname, 'config', 'default-fingerprint.json');

/**
 * 指纹配置同步服务
 * - 应用启动时从远程拉取最新配置
 * - 拉取失败时回退到本地缓存或内置默认配置
 */
export class FingerprintSyncService {
  private configDir: string;
  private configPath: string;
  private syncUrl: string | null;
  private cachedConfig: FingerprintConfig | null = null;

  constructor(syncUrl?: string) {
    this.configDir = path.join(app.getPath('userData'), 'config');
    this.configPath = path.join(this.configDir, CONFIG_FILENAME);
    this.syncUrl = syncUrl ?? null;
  }

  /**
   * 初始化：确保配置目录存在，并加载配置
   */
  async initialize(): Promise<FingerprintConfig> {
    if (!fs.existsSync(this.configDir)) {
      fs.mkdirSync(this.configDir, { recursive: true });
    }

    // 尝试远程同步
    if (this.syncUrl) {
      try {
        const remoteConfig = await this.fetchRemoteConfig(this.syncUrl);
        this.saveConfig(remoteConfig);
        this.cachedConfig = remoteConfig;
        console.log('[SyncService] 远程指纹配置同步成功');
        return remoteConfig;
      } catch (err) {
        console.warn('[SyncService] 远程同步失败，回退到本地配置:', err);
      }
    }

    // 回退：读取本地缓存
    return this.loadLocalConfig();
  }

  /**
   * 获取当前指纹配置
   */
  getConfig(): FingerprintConfig {
    if (this.cachedConfig) return this.cachedConfig;
    return this.loadLocalConfig();
  }

  /**
   * 从远程 HTTPS 地址拉取配置（强制 HTTPS）
   */
  private fetchRemoteConfig(url: string): Promise<FingerprintConfig> {
    return new Promise((resolve, reject) => {
      if (!url.startsWith('https://')) {
        return reject(new Error('同步地址必须使用 HTTPS 协议'));
      }

      https.get(url, (res) => {
        if (res.statusCode !== 200) {
          return reject(new Error(`HTTP ${res.statusCode}`));
        }

        let data = '';
        res.on('data', (chunk: Buffer) => { data += chunk.toString(); });
        res.on('end', () => {
          try {
            const config = JSON.parse(data) as FingerprintConfig;
            resolve(config);
          } catch {
            reject(new Error('配置 JSON 解析失败'));
          }
        });
      }).on('error', reject);
    });
  }

  /**
   * 加载本地配置（缓存 → 内置默认）
   */
  private loadLocalConfig(): FingerprintConfig {
    // 优先读取本地缓存的配置
    if (fs.existsSync(this.configPath)) {
      try {
        const raw = fs.readFileSync(this.configPath, 'utf-8');
        this.cachedConfig = JSON.parse(raw) as FingerprintConfig;
        console.log('[SyncService] 已加载本地缓存配置');
        return this.cachedConfig;
      } catch {
        console.warn('[SyncService] 本地缓存配置损坏，使用默认配置');
      }
    }

    // 最终回退：使用内置默认配置
    const raw = fs.readFileSync(DEFAULT_CONFIG_PATH, 'utf-8');
    this.cachedConfig = JSON.parse(raw) as FingerprintConfig;
    console.log('[SyncService] 已加载内置默认配置');
    return this.cachedConfig;
  }

  /**
   * 持久化配置到本地
   */
  private saveConfig(config: FingerprintConfig): void {
    fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2), 'utf-8');
  }
}
