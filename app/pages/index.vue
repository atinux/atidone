<script setup lang="ts">
const { loggedIn } = useUserSession()
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="space-y-3">
      <p class="font-mono text-xs uppercase tracking-[0.12em] text-muted">
        Server-rendered demo
      </p>
      <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-highlighted text-balance">
        Full-stack todos, zero config.
      </h1>
      <p class="text-sm sm:text-base text-toned leading-relaxed max-w-[56ch]">
        A <a
          href="https://nuxt.com"
          target="_blank"
          rel="noopener"
          class="font-medium text-highlighted underline decoration-primary decoration-2 underline-offset-4 hover:bg-primary/20 transition-colors"
        >Nuxt</a> demo hosted on <a
          href="https://vercel.com"
          target="_blank"
          rel="noopener"
          class="font-medium text-highlighted underline decoration-primary decoration-2 underline-offset-4 hover:bg-primary/20 transition-colors"
        >Vercel</a> with server-side rendering, server functions, and a <a
          href="https://turso.tech"
          target="_blank"
          rel="noopener"
          class="font-medium text-highlighted underline decoration-primary decoration-2 underline-offset-4 hover:bg-primary/20 transition-colors"
        >Turso</a> SQLite database.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-3">
      <UButton
        v-if="!loggedIn"
        to="/api/auth/github"
        color="neutral"
        variant="solid"
        size="lg"
        icon="i-simple-icons-github"
        label="Login with GitHub"
        external
      />
      <UButton
        v-else
        to="/todos"
        color="primary"
        variant="solid"
        size="lg"
        trailing-icon="i-lucide-arrow-right"
        label="Open todos"
      />
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 border border-default divide-y sm:divide-y-0 sm:divide-x divide-default">
      <a
        href="https://hub.nuxt.com/docs/features/database"
        target="_blank"
        rel="noopener"
        class="group p-3.5 bg-default/50 hover:bg-muted transition-colors"
      >
        <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          Database
        </p>
        <p class="mt-1 text-sm font-semibold text-highlighted group-hover:underline decoration-primary decoration-2 underline-offset-4">
          NuxtHub DB
        </p>
      </a>

      <a
        href="https://github.com/atinux/nuxt-auth-utils"
        target="_blank"
        rel="noopener"
        class="group p-3.5 bg-default/50 hover:bg-muted transition-colors"
      >
        <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          Auth
        </p>
        <p class="mt-1 text-sm font-semibold text-highlighted group-hover:underline decoration-primary decoration-2 underline-offset-4">
          nuxt-auth-utils
        </p>
      </a>

      <a
        href="https://github.com/atinux/nuxt-functions"
        target="_blank"
        rel="noopener"
        class="group p-3.5 bg-default/50 hover:bg-muted transition-colors"
      >
        <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          Mutations
        </p>
        <p class="mt-1 text-sm font-semibold text-highlighted group-hover:underline decoration-primary decoration-2 underline-offset-4">
          Server Functions
        </p>
      </a>
    </div>

    <USeparator />

    <p class="font-mono text-xs leading-relaxed text-muted">
      No personal GitHub data is stored. Only your todos linked to your GitHub ID are saved in the database.
    </p>
  </div>
</template>
