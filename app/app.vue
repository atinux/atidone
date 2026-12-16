<script setup lang="ts">
import type { DropdownMenuItem } from '#ui/types'

const { loggedIn, user, clear } = useUserSession()
const { fxEnabled, soundEnabled, toggleFx, toggleSound } = useBrutalistFx()

// `user` is nullable and the `v-if` does not narrow it inside the dropdown slot
const login = computed(() => user.value?.login ?? '')

watch(loggedIn, () => {
  if (!loggedIn.value) {
    navigateTo('/')
  }
})

useHead({
  htmlAttrs: { lang: 'en' },
  link: [{ rel: 'icon', href: '/icon.png' }]
})

const requestURL = useRequestURL()
const title = 'Atidone'
const description = 'A Nuxt demo hosted on Vercel with server-side rendering, GitHub authentication and a Turso SQLite database.'
const ogImage = `${requestURL.origin}/social-image.png`
const ogVideo = `${requestURL.origin}/social-video.mp4`

useSeoMeta({
  viewport: 'width=device-width, initial-scale=1, maximum-scale=1',
  title,
  description,
  ogType: 'website',
  ogTitle: title,
  ogDescription: description,
  ogImage,
  ogImageType: 'image/png',
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: 'Atidone brutalist todo app powered by Nuxt 5, Nitro v3, and Turso',
  ogVideo,
  ogVideoSecureUrl: requestURL.protocol === 'https:' ? ogVideo : undefined,
  ogVideoType: 'video/mp4',
  ogVideoWidth: 1200,
  ogVideoHeight: 630,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
  twitterImage: ogImage
})

const items = [
  [
    {
      label: 'Logout',
      icon: 'i-lucide-log-out',
      onSelect: clear
    }
  ]
] satisfies DropdownMenuItem[][]
</script>

<template>
  <UApp>
    <UContainer class="min-h-dvh flex flex-col justify-center py-8 sm:py-14">
      <UCard
        variant="outline"
        data-atidone-card
      >
        <template #header>
          <div class="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
            <NuxtLink
              to="/"
              class="inline-flex items-center gap-2.5 text-base font-bold uppercase tracking-[0.14em] text-highlighted focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              <span
                class="size-3 bg-primary ring-1 ring-inverted dark:ring-primary shrink-0"
                aria-hidden="true"
              />
              Atidone
            </NuxtLink>

            <UFieldGroup size="sm">
              <UDropdownMenu
                v-if="loggedIn && user"
                :items="items"
                size="xs"
                :content="{ align: 'end' }"
              >
                <UButton
                  color="neutral"
                  variant="outline"
                  :label="login"
                  :avatar="{ src: `https://github.com/${login}.png`, alt: login }"
                  trailing-icon="i-lucide-chevron-down"
                  :ui="{
                    base: 'ps-1.5 pe-2 hover:z-[1]',
                    leadingAvatar: 'ring-0',
                    trailingIcon: 'size-3.5 text-muted'
                  }"
                />
              </UDropdownMenu>

              <UColorModeButton
                variant="outline"
                color="neutral"
                square
                :ui="{ base: 'size-7 justify-center hover:z-[1]', leadingIcon: 'size-3.5' }"
              />
            </UFieldGroup>
          </div>

          <nav
            v-if="loggedIn"
            aria-label="Todo views"
            class="grid grid-cols-2 border-t border-inverted dark:border-default divide-x divide-inverted dark:divide-default"
          >
            <NuxtLink
              to="/todos"
              class="flex items-center justify-between px-5 py-2.5 sm:px-6 font-mono text-xs uppercase tracking-[0.08em] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              :class="
                $route.path === '/todos'
                  ? 'bg-inverted text-inverted font-semibold'
                  : 'bg-muted/60 text-toned hover:text-highlighted hover:bg-muted'
              "
            >
              <span class="inline-flex items-center gap-2">
                <span class="opacity-60">01</span>
                Todos
              </span>
              <span
                v-if="$route.path === '/todos'"
                class="size-1.5 bg-primary shrink-0"
                aria-hidden="true"
              />
            </NuxtLink>

            <NuxtLink
              to="/optimistic-todos"
              class="flex items-center justify-between px-5 py-2.5 sm:px-6 font-mono text-xs uppercase tracking-[0.08em] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              :class="
                $route.path === '/optimistic-todos'
                  ? 'bg-inverted text-inverted font-semibold'
                  : 'bg-muted/60 text-toned hover:text-highlighted hover:bg-muted'
              "
            >
              <span class="inline-flex items-center gap-2">
                <span class="opacity-60">02</span>
                Optimistic
              </span>
              <span
                v-if="$route.path === '/optimistic-todos'"
                class="size-1.5 bg-primary shrink-0"
                aria-hidden="true"
              />
            </NuxtLink>
          </nav>
        </template>

        <NuxtPage />
      </UCard>

      <footer class="flex items-center justify-between gap-4 mt-5 px-1">
        <p class="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
          Nuxt 5 · Nitro v3 · Turso
        </p>

        <div class="flex items-center gap-1">
          <ClientOnly>
            <UButton
              color="neutral"
              variant="ghost"
              size="xs"
              :icon="fxEnabled ? 'i-lucide-zap' : 'i-lucide-zap-off'"
              :label="fxEnabled ? 'FX' : 'FX off'"
              :aria-pressed="fxEnabled"
              :aria-label="fxEnabled ? 'Disable visual effects' : 'Enable visual effects'"
              :class="fxEnabled ? 'text-toned' : 'text-dimmed'"
              @click="toggleFx"
            />
            <UButton
              color="neutral"
              variant="ghost"
              size="xs"
              square
              :icon="soundEnabled ? 'i-lucide-volume-2' : 'i-lucide-volume-x'"
              :aria-pressed="soundEnabled"
              :aria-label="soundEnabled ? 'Mute sound effects' : 'Unmute sound effects'"
              :class="soundEnabled ? 'text-toned' : 'text-dimmed'"
              @click="toggleSound"
            />
          </ClientOnly>
          <UButton
            href="https://github.com/atinux/atidone"
            target="_blank"
            rel="noopener"
            color="neutral"
            variant="ghost"
            size="xs"
            square
            icon="i-simple-icons-github"
            aria-label="Atidone on GitHub"
          />
          <UButton
            href="https://x.com/atinux"
            target="_blank"
            rel="noopener"
            color="neutral"
            variant="ghost"
            size="xs"
            square
            icon="i-simple-icons-x"
            aria-label="Atinux on X"
          />
        </div>
      </footer>
    </UContainer>
  </UApp>
</template>
