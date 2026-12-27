<script setup lang="ts">
import { PhShieldCheck } from '@phosphor-icons/vue'
</script>

<template>
  <section class="page-section">
    <div class="container legal-container">
      <header class="page-header">
        <span class="page-eyebrow">
          <PhShieldCheck :size="16" weight="duotone" aria-hidden="true" />
          <span>RODO i ochrona danych</span>
        </span>
        <h1 class="page-title">Polityka prywatności</h1>
        <p class="page-subtitle">
          Klauzula informacyjna RODO dotycząca przetwarzania danych wyłącznie na potrzeby obsługi
          zapytań mailowych bez zapisu w bazie danych aplikacji.
        </p>
      </header>

      <div class="surface-card legal-body">
        <h2>1. Architektura bezstanowa</h2>
        <p>
          Aplikacja nie prowadzi bazy danych klientów ani kont użytkowników. Przesyłane formularze
          oraz załączniki są walidowane w locie i przekazywane bezpośrednio na skrzynkę e-mail
          wykonawcy wraz z potwierdzeniem dla nadawcy.
        </p>

        <h2>2. Cel i zakres przetwarzania danych</h2>
        <p>
          Placeholder pełnej klauzuli RODO: administrator danych, podstawa prawna przetwarzania,
          okres przechowywania korespondencji mailowej oraz prawa osoby, której dane dotyczą.
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.legal-container {
  max-width: 820px;
}

.legal-body h2 {
  margin-top: var(--space-5);
  margin-bottom: var(--space-2);
  font-size: 1.125rem;
}

.legal-body h2:first-child {
  margin-top: 0;
}

.legal-body p {
  color: var(--color-text-secondary);
}

.legal-body p:last-child {
  margin-bottom: 0;
}
</style>
