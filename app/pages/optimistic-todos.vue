<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})

const toast = useToast()
const { user } = useUserSession()

// the same entry as /todos, so writes on either page show on both
const { data: todos } = await useServerQuery(listTodos)
const { title } = createTodo.fields

useTodoFx(todos)

const completedCount = computed(() => todos.value?.filter(todo => todo.completed).length ?? 0)

// Each write shows its change at once. The response sends `listTodos` back, and its data replaces
// the change in the same render; a failure removes only this write's change.

// a negative id marks a todo the server hasn't saved yet
let nextTemporaryId = 0
function addTodo({ title: text }: { title: string }) {
  const id = --nextTemporaryId
  return [
    listTodos.withOverride(list => [...list, { id, title: text.trim(), completed: 0, createdAt: new Date(), userId: user.value!.id }])
  ]
}

// a failure shows under the todo, from `.for(todo.id).error`
function toggle(todo: Todo) {
  toggleTodo.for(todo.id).execute({ id: todo.id, completed: !todo.completed }).updates(
    listTodos.withOverride(list => list.map(t => t.id === todo.id ? { ...t, completed: t.completed ? 0 : 1 } : t))
  )
}

function remove(todo: Todo) {
  deleteTodo.for(todo.id).execute({ id: todo.id }).updates(
    listTodos.withOverride(list => list.filter(t => t.id !== todo.id))
  )
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex items-center justify-between gap-2 font-mono text-xs uppercase tracking-[0.08em] text-muted">
      <span>Optimistic UI</span>
      <span class="tabular-nums text-highlighted font-medium">
        {{ completedCount }}/{{ todos?.length ?? 0 }} done
      </span>
    </div>

    <NuxtForm
      :form="createTodo"
      :preflight="newTodoSchema"
      :updates="addTodo"
      class="flex items-start gap-2"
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
        :data-todo-id="todo.id"
        class="flex items-center gap-3 py-3"
      >
        <span class="font-mono text-xs tabular-nums text-dimmed w-6 shrink-0 select-none">
          {{ String(index + 1).padStart(2, '0') }}
        </span>

        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <span
              class="font-medium break-words"
              :class="todo.completed ? 'line-through text-muted' : todo.id < 0 ? 'text-muted' : 'text-highlighted'"
            >{{ todo.title }}</span>
            <UBadge
              v-if="todo.id < 0"
              color="primary"
              variant="subtle"
              size="xs"
              label="Syncing"
            />
          </div>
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
            :disabled="todo.id < 0"
            :aria-label="todo.completed ? `Mark ${todo.title} incomplete` : `Mark ${todo.title} complete`"
            @update:model-value="toggle(todo)"
          />

          <UButton
            color="error"
            variant="ghost"
            size="xs"
            square
            icon="i-lucide-x"
            :aria-label="`Delete ${todo.title}`"
            :disabled="todo.id < 0"
            @click="remove(todo)"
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
        Add a task above to see instant optimistic updates.
      </p>
    </div>
  </div>
</template>
