<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})

const toast = useToast()
const { data: todos } = await useServerQuery(listTodos)
const { title } = createTodo.fields

const completedCount = computed(() => todos.value?.filter(todo => todo.completed).length ?? 0)
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex items-center justify-between gap-2 font-mono text-xs uppercase tracking-[0.08em] text-muted">
      <span>Server round-trip</span>
      <span class="tabular-nums text-highlighted font-medium">
        {{ completedCount }}/{{ todos?.length ?? 0 }} done
      </span>
    </div>

    <!-- works without JavaScript: the page posts to itself and renders the issues -->
    <!-- @error is for a failed request, such as an expired session; field issues show under the input -->
    <NuxtForm
      :form="createTodo"
      :preflight="newTodoSchema"
      class="flex items-start gap-2"
      @success="toast.add({ title: `Todo &quot;${$event.title}&quot; created.` })"
      @error="toast.add({ title: 'Unexpected Error', color: 'error' })"
    >
      <UFormField
        :error="title.issues()?.[0]?.message"
        class="flex-1"
      >
        <UInput
          v-bind="title.as('text')"
          size="lg"
          class="w-full"
          placeholder="Make a Nuxt demo"
          aria-label="Todo title"
          autocomplete="off"
          autofocus
        />
      </UFormField>

      <!-- @mousedown.prevent keeps the focus in the input, ready for the next todo -->
      <UButton
        type="submit"
        color="primary"
        size="lg"
        icon="i-lucide-plus"
        label="Add"
        :loading="createTodo.pending"
        @mousedown.prevent
      />
    </NuxtForm>

    <ul
      v-if="todos?.length"
      class="border-t border-default divide-y divide-default"
    >
      <li
        v-for="(todo, index) of todos"
        :key="todo.id"
        class="flex items-center gap-3 py-3"
      >
        <span class="font-mono text-xs tabular-nums text-dimmed w-6 shrink-0 select-none">
          {{ String(index + 1).padStart(2, '0') }}
        </span>

        <div class="flex-1 min-w-0">
          <span
            class="font-medium break-words"
            :class="todo.completed ? 'line-through text-muted' : 'text-highlighted'"
          >{{ todo.title }}</span>
          <p
            v-if="toggleTodo.for(todo.id).error || deleteTodo.for(todo.id).error"
            class="mt-1 font-mono text-xs text-error"
          >
            {{ toggleTodo.for(todo.id).error?.message ?? deleteTodo.for(todo.id).error?.message }}
          </p>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <USwitch
            :model-value="Boolean(todo.completed)"
            :loading="toggleTodo.for(todo.id).pending"
            :aria-label="todo.completed ? `Mark ${todo.title} incomplete` : `Mark ${todo.title} complete`"
            @update:model-value="toggleTodo.for(todo.id).execute({ id: todo.id, completed: $event })"
          />

          <UButton
            color="error"
            variant="ghost"
            size="xs"
            square
            icon="i-lucide-x"
            :aria-label="`Delete ${todo.title}`"
            :loading="deleteTodo.for(todo.id).pending"
            @click="deleteTodo.for(todo.id).execute({ id: todo.id })"
          />
        </div>
      </li>
    </ul>

    <div
      v-else
      class="border border-dashed border-default bg-default/50 px-4 py-8 text-center"
    >
      <p class="font-mono text-xs uppercase tracking-[0.08em] text-muted">
        No todos yet
      </p>
      <p class="mt-1 text-sm text-dimmed">
        Add your first task above to test server functions.
      </p>
    </div>
  </div>
</template>
