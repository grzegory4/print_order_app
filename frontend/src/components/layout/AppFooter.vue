<script setup lang="ts">
import { PhCube, PhEnvelopeSimple, PhPrinter, PhShieldCheck } from '@phosphor-icons/vue'
import materialsJson from '@root/materials.json'
import pricingJson from '@/config/pricing.json'
import { BRAND_NAME, LEGAL_NAV_ITEMS, MAIN_NAV_ITEMS } from '@/config/navigation'
import type { MaterialsCatalog, PricingConfig } from '@/types/pricing'

const pricing = pricingJson as PricingConfig
const materials = materialsJson as MaterialsCatalog
const materialNames = Object.values(materials).map((item) => item.name)
const buildVolume = pricing.hardwareLimits.buildVolumeMm
const currentYear = new Date().getFullYear()
</script>

<template>
  <footer class="app-footer">
    <div class="container">
      <div class="footer-grid">
        <div class="footer-brand-col">
          <RouterLink to="/" class="footer-brand">
            <PhCube :size="22" weight="duotone" aria-hidden="true" />
            <span>{{ BRAND_NAME }}</span>
          </RouterLink>
          <p class="footer-description">
            Wycena druku 3D online z gotowych plików STL/OBJ oraz projektowanie CAD i inżynieria
            odwrotna na życzenie.
          </p>
          <p class="footer-privacy-note">
            <PhShieldCheck :size="16" weight="duotone" aria-hidden="true" />
            <span>Bez zakładania konta — wszystkie ustalenia realizowane są bezpośrednio przez e-mail.</span>
          </p>
        </div>

        <div class="footer-col">
          <h2 class="footer-heading">Nawigacja</h2>
          <ul class="footer-links">
            <li v-for="item in MAIN_NAV_ITEMS" :key="item.to">
              <RouterLink :to="item.to" class="footer-link">
                {{ item.label }}
              </RouterLink>
            </li>
          </ul>
        </div>

        <div class="footer-col">
          <h2 class="footer-heading">Park maszynowy</h2>
          <ul class="footer-specs">
            <li>
              <PhPrinter :size="16" weight="duotone" aria-hidden="true" />
              <span>{{ pricing.hardwareLimits.printerModel }} ({{ pricing.hardwareLimits.technology }})</span>
            </li>
            <li>
              <span>Pole robocze: {{ buildVolume.x }} × {{ buildVolume.y }} × {{ buildVolume.z }} mm</span>
            </li>
            <li>
              <span>Materiały: {{ materialNames.join(', ') }}</span>
            </li>
          </ul>
        </div>

        <div class="footer-col">
          <h2 class="footer-heading">Informacje prawne</h2>
          <ul class="footer-links">
            <li v-for="item in LEGAL_NAV_ITEMS" :key="item.to">
              <RouterLink :to="item.to" class="footer-link">
                {{ item.label }}
              </RouterLink>
            </li>
          </ul>
          <p class="footer-contact">
            <PhEnvelopeSimple :size="16" weight="duotone" aria-hidden="true" />
            <span>kontakt@druk3dstudio.example</span>
          </p>
        </div>
      </div>

      <div class="footer-bottom">
        <p class="footer-copy">© {{ currentYear }} {{ BRAND_NAME }}. Wszelkie prawa zastrzeżone.</p>
        <div class="footer-bottom-links">
          <RouterLink
            v-for="item in LEGAL_NAV_ITEMS"
            :key="item.to"
            :to="item.to"
            class="footer-bottom-link"
          >
            {{ item.label }}
          </RouterLink>
        </div>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.app-footer {
  margin-top: auto;
  background-color: var(--color-surface);
  border-top: 1px solid var(--color-border);
  padding-top: var(--space-12);
  padding-bottom: var(--space-6);
}

.footer-grid {
  display: grid;
  grid-template-columns: 1.6fr 1fr 1.2fr 1fr;
  gap: var(--space-8);
  padding-bottom: var(--space-8);
  border-bottom: 1px solid var(--color-border);
}

.footer-brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
  font-size: 1.0625rem;
  font-weight: 700;
  color: var(--color-text-primary);
}

.footer-brand svg {
  color: var(--color-primary);
}

.footer-description {
  margin-bottom: var(--space-3);
  font-size: 0.9375rem;
  color: var(--color-text-secondary);
}

.footer-privacy-note {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  margin-bottom: 0;
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

.footer-privacy-note svg {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--color-primary);
}

.footer-heading {
  margin-bottom: var(--space-3);
  font-size: 0.875rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-text-primary);
}

.footer-links,
.footer-specs {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: 0.9375rem;
  color: var(--color-text-secondary);
}

.footer-specs li {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.footer-link {
  color: var(--color-text-secondary);
  transition: color var(--transition-fast);
}

.footer-link:hover {
  color: var(--color-primary);
}

.footer-contact {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-4);
  margin-bottom: 0;
  font-size: 0.875rem;
  color: var(--color-text-muted);
}

.footer-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-3);
  padding-top: var(--space-6);
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

.footer-copy {
  margin: 0;
}

.footer-bottom-links {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.footer-bottom-link:hover {
  color: var(--color-text-primary);
}

@media (max-width: 960px) {
  .footer-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .footer-grid {
    grid-template-columns: 1fr;
    gap: var(--space-6);
  }
}
</style>
