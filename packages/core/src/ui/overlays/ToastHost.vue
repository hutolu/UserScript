<script setup lang="ts">
import { VSnackbar } from 'vuetify/components'
import { toastState } from '../../composables/toast'
</script>

<template>
  <VSnackbar
    v-model="toastState.show"
    :color="toastState.kind"
    :timeout="-1"
    contained
  >
    {{ toastState.text }}
  </VSnackbar>
</template>
