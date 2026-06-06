<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useDataModelingStore } from '../stores/dataModeling'
import ModelDesigner from '../components/dataModeling/ModelDesigner.vue'

const route = useRoute()
const store = useDataModelingStore()
const loaded = ref(false)

onMounted(async () => {
  await store.loadEntities()
  const entityId = route.params.id as string
  if (entityId) {
    // Wait for store to have the entity
    const found = store.entities.find((e) => e.id === entityId)
    if (found) {
      store.selectEntity(entityId)
    }
  }
  loaded.value = true
})
</script>

<template>
  <div style="height: calc(100vh - 100px); margin: -20px">
    <ModelDesigner />
  </div>
</template>
