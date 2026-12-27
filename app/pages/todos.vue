<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})

const toast = useToast()
const { data: todos } = await useAsyncData(listTodos)
const { onCreateError, onRowError } = useTodoFx(todos)

const title = ref('')
const titleError = ref<string>()
const creating = ref(false)
const toggling = reactive(new Set<number>())
const deleting = reactive(new Set<number>())
const rowErrors = reactive(new Map<number, string>())

const completedCount = computed(() => todos.value?.filter(todo => todo.completed).length ?? 0)

async function addTodo() {
  if (creating.value) return
  const parsed = newTodoSchema.safeParse({ title: title.value })
  if (!parsed.success) {
    titleError.value = parsed.error.issues[0]?.message
    onCreateError()
    return
  }

  titleError.value = undefined
  creating.value = true
  const submitted = title.value
  try {
    await createTodo(parsed.data)
    if (title.value === submitted) title.value = ''
  }
  catch {
    toast.add({ title: 'Unexpected Error', color: 'error' })
    onCreateError()
  }
  finally {
    creating.value = false
  }
}

async function toggle(todo: Todo, completed: boolean) {
  if (toggling.has(todo.id)) return
  rowErrors.delete(todo.id)
  toggling.add(todo.id)
  try {
    await toggleTodo({ id: todo.id, completed })
  }
  catch (error) {
    rowErrors.set(todo.id, getErrorMessage(error))
    onRowError(todo.id)
  }
  finally {
    toggling.delete(todo.id)
  }
}

async function remove(todo: Todo) {
  if (deleting.has(todo.id)) return
  rowErrors.delete(todo.id)
  deleting.add(todo.id)
  try {
    await deleteTodo({ id: todo.id })
  }
  catch (error) {
    rowErrors.set(todo.id, getErrorMessage(error))
    onRowError(todo.id)
  }
  finally {
    deleting.delete(todo.id)
  }
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex items-center justify-between gap-2 font-mono text-xs uppercase tracking-[0.08em] text-muted">
      <span>Server round-trip</span>
      <span class="tabular-nums text-highlighted font-medium">
        {{ completedCount }}/{{ todos?.length ?? 0 }} done
      </span>
    </div>

    <form
      class="flex items-start gap-2"
      @submit.prevent="addTodo"
    >
      <UFormField
        :error="titleError"
        class="flex-1"
      >
        <UInput
          v-model="title"
          name="title"
          size="lg"
          class="w-full"
          placeholder="Make a Nuxt demo"
          aria-label="Todo title"
          autocomplete="off"
          autofocus
          @update:model-value="titleError = undefined"
        />
      </UFormField>

      <!-- @mousedown.prevent keeps the focus in the input, ready for the next todo -->
      <UButton
        type="submit"
        color="primary"
        size="lg"
        icon="i-lucide-plus"
        label="Add"
        :loading="creating"
        @mousedown.prevent
      />
    </form>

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
          <span
            class="font-medium break-words"
            :class="todo.completed ? 'line-through text-muted' : 'text-highlighted'"
          >{{ todo.title }}</span>
          <p
            v-if="rowErrors.get(todo.id)"
            class="mt-1 font-mono text-xs text-error"
          >
            {{ rowErrors.get(todo.id) }}
          </p>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <USwitch
            :model-value="Boolean(todo.completed)"
            :loading="toggling.has(todo.id)"
            :aria-label="todo.completed ? `Mark ${todo.title} incomplete` : `Mark ${todo.title} complete`"
            @update:model-value="toggle(todo, $event)"
          />

          <UButton
            color="error"
            variant="ghost"
            size="xs"
            square
            icon="i-lucide-x"
            :aria-label="`Delete ${todo.title}`"
            :loading="deleting.has(todo.id)"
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
        Add your first task above to test server functions.
      </p>
    </div>
  </div>
</template>
