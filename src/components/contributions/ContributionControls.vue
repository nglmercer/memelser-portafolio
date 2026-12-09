<template>
  <div class="cosmos-controls">
    <div class="cosmos-controls-group" role="group" :aria-label="String($t('cosmosWorld'))">
      <button
        type="button"
        class="cosmos-tool"
        :class="{ 'is-active': world === 'galaxy' }"
        :aria-pressed="world === 'galaxy'"
        :data-tooltip="String($t('worldGalaxy'))"
        :aria-label="String($t('worldGalaxy'))"
        @click="emit('setWorld', 'galaxy')"
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="3.2" />
          <path d="M3.4 9.4c2.4 2.6 14.8 2.6 17.2 0M3.4 14.6c2.4-2.6 14.8-2.6 17.2 0" />
        </svg>
      </button>
      <button
        type="button"
        class="cosmos-tool"
        :class="{ 'is-active': world === 'city' }"
        :aria-pressed="world === 'city'"
        :data-tooltip="String($t('worldCity'))"
        :aria-label="String($t('worldCity'))"
        @click="emit('setWorld', 'city')"
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16M6 20V9h4v11M14 20V5h4v15M8 12h.01M8 15h.01M16 8h.01M16 11h.01M16 14h.01" /></svg>
      </button>
    </div>
    <div v-if="world === 'city'" class="cosmos-controls-group" role="group" :aria-label="String($t('cosmosCamera'))">
      <button
        type="button"
        class="cosmos-tool"
        :class="{ 'is-active': cameraMode === 'orbit' }"
        :aria-pressed="cameraMode === 'orbit'"
        :data-tooltip="String($t('cameraOrbit'))"
        :aria-label="String($t('cameraOrbit'))"
        @click="emit('setCameraMode', 'orbit')"
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M2.5 12c2.2 3.2 16.8 3.2 19 0-2.2-3.2-16.8-3.2-19 0Z" /></svg>
      </button>
      <button
        type="button"
        class="cosmos-tool"
        :class="{ 'is-active': cameraMode === 'follow' }"
        :aria-pressed="cameraMode === 'follow'"
        :data-tooltip="String($t('cameraFollow'))"
        :aria-label="String($t('cameraFollow'))"
        @click="emit('setCameraMode', 'follow')"
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v10m0 0-3.5-3.5M12 13l3.5-3.5M4 17h16M4 21h16" /></svg>
      </button>
    </div>
    <div class="cosmos-controls-group" role="group" :aria-label="String($t('cosmosCamera'))">
      <button
        type="button"
        class="cosmos-tool"
        :data-tooltip="String($t('cosmosZoomIn'))"
        :aria-label="String($t('cosmosZoomIn'))"
        @click="emit('zoom', 0.84)"
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m16.5 16.5 4 4M11 8v6M8 11h6" /></svg>
      </button>
      <button
        type="button"
        class="cosmos-tool"
        :data-tooltip="String($t('cosmosZoomOut'))"
        :aria-label="String($t('cosmosZoomOut'))"
        @click="emit('zoom', 1.19)"
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m16.5 16.5 4 4M8 11h6" /></svg>
      </button>
      <button
        type="button"
        class="cosmos-tool"
        :data-tooltip="String($t('cosmosReset'))"
        :aria-label="String($t('cosmosReset'))"
        @click="emit('resetView')"
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7" /></svg>
      </button>
      <button
        type="button"
        class="cosmos-tool"
        :data-tooltip="String($t('cosmosReplay'))"
        :aria-label="String($t('cosmosReplay'))"
        @click="emit('replayIntro')"
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v6h6M4 11a8 8 0 1 1 1.5 6" /></svg>
      </button>
      <button
        type="button"
        class="cosmos-tool"
        :data-tooltip="String(isFullscreen ? $t('cosmosExitFullscreen') : $t('cosmosFullscreen'))"
        :aria-label="String(isFullscreen ? $t('cosmosExitFullscreen') : $t('cosmosFullscreen'))"
        @click="emit('fullscreen')"
      >
        <svg v-if="isFullscreen" class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></svg>
        <svg v-else class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CameraMode, CosmosWorld } from '../../contributions/scene/contributionsScene';

defineProps<{
  world: CosmosWorld;
  cameraMode: CameraMode;
  isFullscreen: boolean;
}>();

const emit = defineEmits<{
  (e: 'setWorld', world: CosmosWorld): void;
  (e: 'setCameraMode', mode: CameraMode): void;
  (e: 'zoom', factor: number): void;
  (e: 'resetView'): void;
  (e: 'replayIntro'): void;
  (e: 'fullscreen'): void;
}>();
</script>
