<script setup lang="ts">
import { defineAsyncComponent, type Component } from 'vue'
import { useRoute } from 'vue-router'
import { books, kinds, type Extra } from './schema'
const page = useRoute().name as Extra
const component = defineAsyncComponent<Component>(() =>
  page === 'home'
    ? import('./Home.vue')
    : books.some((b) => b === page)
      ? import('./Directory.vue')
      : kinds.some((k) => k === page) || page === 'approval'
        ? import('./Orders.vue')
        : page.endsWith('Report') || page === 'analysis'
          ? import('./Reports.vue')
          : import('./Events.vue'),
)
</script>
<template>
  <div class="vpage"><component :is="component" :page="page" /></div>
</template>
