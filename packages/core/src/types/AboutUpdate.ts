/**
 * 一次版本检查的结果。只有数字与标识：
 * `target` 是目标渠道 key（release / dev），显示成「正式版 / 开发版」由组件说了算。
 */

export type AboutUpdate = {
  kind: 'latest' | 'newer' | 'older';
  /** 远端版本号；没读到就是空。 */
  remote?: string;
  /** 是否切到了别的通道检查。 */
  cross?: boolean;
  /** 目标渠道 key。 */
  target?: string;
  href?: string;
};
