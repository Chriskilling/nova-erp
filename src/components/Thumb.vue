<script setup lang="ts">
defineProps<{ image: number }>()
</script>
<template>
  <svg
    class="thumb"
    viewBox="0 0 40 40"
    :style="{
      color: ['#3766ba', '#127368', '#965bac', '#945018', '#44526b'][image],
      background: ['#e2edff', '#d3f5ee', '#f4e5fe', '#ffedcf', '#e8eef6'][image],
    }"
    fill="currentColor"
  >
    <path
      v-if="![0, 1, 2, 3, 4].includes(image)"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      d="M6 7H34V33H6ZM6 27L14 18L23 26L28 20L34 27"
    />
    <g v-else-if="image === 0">
      <path d="M8 25v-5a12 12 0 1 1 24 0v5" stroke="currentColor" fill="none" stroke-width="3" />
      <rect x="6" y="19" width="9" height="13" rx="4" />
      <rect x="25" y="19" width="9" height="13" rx="4" />
    </g>
    <g v-else-if="image === 1" transform="rotate(-15 20 20)">
      <rect x="4" y="11" width="32" height="18" rx="4" />
      <path stroke="white" stroke-width="2.5" stroke-dasharray="3 2" d="M8 16h24M8 20h24M8 24h24" />
    </g>
    <path v-else-if="image === 2" d="M13 8H27L33 23H22V30H29V33H11V30H18V23H7Z" />
    <g v-else-if="image === 3">
      <rect x="7" y="13" width="26" height="20" rx="5" />
      <path stroke="currentColor" fill="none" stroke-width="3" d="M15 16V9H25V16" />
      <path stroke="white" d="M9 20H31" />
    </g>
    <g v-else>
      <rect x="10" y="6" width="20" height="28" rx="4" />
      <path fill="white" d="M22 10 14 22H20L18 30 26 18H20Z" />
    </g>
  </svg>
</template>
