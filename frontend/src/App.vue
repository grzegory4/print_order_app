<script setup lang="ts">
  import { onMounted } from 'vue'

  onMounted(async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/health')
      const data = await response.json()
      console.log('Sukces! Odpowiedź z FastAPI:', data)
    } catch (error) {
      console.error('Błąd połączenia lub CORS:', error)
    }
  })
</script>

<template>
  <RouterView />
</template>

<style scoped></style>
