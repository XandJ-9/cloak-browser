import { session } from 'electron';

export interface ProxyConfig {
  proxyRules: string; // e.g. 'socks5://127.0.0.1:1080'
}

/**
 * 代理管理器
 * - 为指定 partition 的 session 设置代理
 * - 支持全局代理和按身份(partition)代理
 */
export class ProxyManager {
  /**
   * 为指定 partition 设置代理规则
   */
  async setProxy(partition: string, config: ProxyConfig): Promise<void> {
    const ses = session.fromPartition(partition);
    await ses.setProxy({ proxyRules: config.proxyRules });
    console.log(`[ProxyManager] 代理已应用到 ${partition}: ${config.proxyRules}`);
  }

  /**
   * 清除指定 partition 的代理设置
   */
  async clearProxy(partition: string): Promise<void> {
    const ses = session.fromPartition(partition);
    await ses.setProxy({ proxyRules: '' });
    console.log(`[ProxyManager] 代理已清除: ${partition}`);
  }
}
