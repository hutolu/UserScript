import * as Vue from 'vue'
import * as Vuetify from 'vuetify'
import * as VuetifyComponents from 'vuetify/components'
import * as VuetifyDirectives from 'vuetify/directives'
import * as Makoo from '@makoojs/core'
import * as MakooVue from '@makoojs/vue'
import * as common from '../index'
import 'vuetify/styles'
import '../styles/host.scss'
import '../styles/shell.scss'

const api = {
  Vue,
  Vuetify,
  VuetifyComponents,
  VuetifyDirectives,
  Makoo,
  MakooVue,
  common,
  vendorInfo: { vue: Vue.version },
}

const w = window as any
w.HTL = api
w.HTLVue = Vue
w.HTLVuetify = Vuetify
w.HTLVuetifyComponents = VuetifyComponents
w.HTLVuetifyDirectives = VuetifyDirectives
w.HTLMakoo = Makoo
w.HTLMakooVue = MakooVue
w.HTLCommon = common

export {
  Vue,
  Vuetify,
  VuetifyComponents,
  VuetifyDirectives,
  Makoo,
  MakooVue,
  common,
}
