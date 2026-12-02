import { defineComponent, h, type Component } from 'vue'
import type { IconSet } from 'vuetify'
import { brandImageUrl } from './brand-icon'

/**
 * 品牌图标集：`brand:<名>` / `brand:<图片地址>` 的统一渲染端。
 *
 * 图标串由 `brand-icon.ts` 产出，这里只负责把 `brand:` 之后的取值换成 `<img src>`
 * （名走品牌图床，完整地址直接用），并在加载失败时回退一次。
 */
function onBrandError(event: Event) {
  const img = event.target as HTMLImageElement | null
  const fallback = img?.dataset.brandFallback
  if (!img || img.dataset.fallback || !fallback) return
  img.dataset.fallback = '1'
  img.src = fallback
}

const BrandIcon = defineComponent({
  name: 'BrandIcon',
  inheritAttrs: false,
  props: {
    tag: { type: [String, Object, Function], required: true },
    icon: { type: [String, Function, Object, Array], default: undefined },
  },
  setup(props, { attrs }) {
    return () => {
      const name = typeof props.icon === 'string' ? props.icon : ''
      const fallback = String((attrs as Record<string, unknown>)['data-brand-fallback'] || '')
      return h(
        props.tag as string | Component,
        attrs,
        {
          default: () => [
            h('img', {
              class: 'v-icon__brand',
              src: name ? brandImageUrl(name) : undefined,
              alt: '',
              draggable: false,
              'data-brand-fallback': fallback,
              onError: onBrandError,
            }),
          ],
        },
      )
    }
  },
})

export const brand: IconSet = {
  component: BrandIcon as unknown as IconSet['component'],
}
