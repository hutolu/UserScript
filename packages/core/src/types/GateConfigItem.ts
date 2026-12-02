import { GateConfigKey } from "./GateConfigKey";

export type GateConfigItem = {
  /** 同步时回传给脚本的标识：core = 核心配置，script = 独立脚本配置。 */
  key: GateConfigKey;
  /** 本地缓存里的版本；0 表示本地还没有这份配置。 */
  localVersion?: number;
  /** 最近一次从远端拿到的版本；0 表示本次还没有拉到过。 */
  remoteVersion?: number;
  /** 这份内容最后一次写进本地缓存的时间（毫秒），0 = 还没有缓存。 */
  at?: number;
  /** 最近一次同步失败：远端版本位置显示失败原因。 */
  failed?: boolean;
  error?: string;
  /** 正在同步（按钮转圈）。 */
  busy?: boolean;
  /** false = 这份配置不提供远端同步，只展示。 */
  syncable?: boolean;
};
