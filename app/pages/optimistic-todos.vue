<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})

interface TodoPatch {
  id: number
  apply: (list: Todo[]) => Todo[]
}

const toast = useToast()
const { user } = useUserSession()

// the same entry as /todos, so writes on either page show on both
const { data: todos } = await useAsyncData(listTodos)

const syncedTodos = ref<Todo[]>(todos.value ?? [])
const patches = ref<TodoPatch[]>([])
let inFlight = 0
let nextPatchId = 0
// a negative id marks a todo the server hasn't saved yet
let nextTemporaryId = 0

watch(todos, (next) => {
  if (inFlight === 0) {
    syncedTodos.value = next ?? []
  }
})

const optimisticTodos = computed(() =>
  patches.value.reduce((list, patch) => patch.apply(list), syncedTodos.value)
)

const { onCreateError, onRowError } = useTodoFx(optimisticTodos)

const title = ref('')
const titleError = ref<string>()
const rowErrors = reactive(new Map<number, string>())
const latestRowRequest = new Map<number, number>()

const completedCount = computed(() => optimisticTodos.value.filter(todo => todo.completed).length)

// Each write layers an optimistic patch over the server list. When the action resolves,
// `listTodos.refresh()` has already updated `todos`; removing the patch and syncing in the same
// turn swaps temporary rows cleanly, and a failure drops only this write's patch.
function applyPatch(apply: (list: Todo[]) => Todo[]) {
  const id = ++nextPatchId
  inFlight++
  patches.value = [...patches.value, { id, apply }]
  return {
    id,
    settle: () => {
      inFlight--
      patches.value = patches.value.filter(patch => patch.id !== id)
      syncedTodos.value = todos.value ?? []
    }
  }
}

async function addTodo() {
  const parsed = newTodoSchema.safeParse({ title: title.value })
  if (!parsed.success) {
    titleError.value = parsed.error.issues[0]?.message
    onCreateError()
    return
  }

  titleError.value = undefined
  title.value = ''

  const tempId = --nextTemporaryId
  const text = parsed.data.title
  const { settle } = applyPatch(list => [
    ...list,
    { id: tempId, title: text, completed: 0, createdAt: new Date(), userId: user.value!.id }
  ])

  try {
    await createTodo({ title: text })
  }
  catch {
    settle()
    if (!title.value) title.value = text
    toast.add({ title: 'Unexpected Error', color: 'error' })
    onCreateError()
    return
  }
  settle()
}

async function toggle(todo: Todo) {
  rowErrors.delete(todo.id)
  const completed = !todo.completed
  const { id, settle } = applyPatch(list =>
    list.map(t => t.id === todo.id ? { ...t, completed: completed ? 1 : 0 } : t)
  )
  latestRowRequest.set(todo.id, id)

  try {
    await toggleTodo({ id: todo.id, completed })
  }
  catch (error) {
    settle()
    if (latestRowRequest.get(todo.id) === id) {
      rowErrors.set(todo.id, getErrorMessage(error))
      onRowError(todo.id)
    }
    return
  }
  settle()
  if (latestRowRequest.get(todo.id) === id) {
    rowErrors.delete(todo.id)
  }
}

async function remove(todo: Todo) {
  rowErrors.delete(todo.id)
  const { id, settle } = applyPatch(list => list.filter(t => t.id !== todo.id))
  latestRowRequest.set(todo.id, id)

  try {
    await deleteTodo({ id: todo.id })
  }
  catch (error) {
    settle()
    if (latestRowRequest.get(todo.id) === id) {
      rowErrors.set(todo.id, getErrorMessage(error))
      onRowError(todo.id)
    }
    return
  }
  settle()
  if (latestRowRequest.get(todo.id) === id) {
    rowErrors.delete(todo.id)
  }
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex items-center justify-between gap-2 font-mono text-xs uppercase tracking-[0.08em] text-muted">
      <span>Optimistic UI</span>
      <span class="tabular-nums text-highlighted font-medium">
        {{ completedCount }}/{{ optimisticTodos.length }} done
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
        @mousedown.prevent
      />
    </form>

    <ul
      v-if="optimisticTodos.length"
      class="border-t border-default divide-y divide-default"
    >
      <li
        v-for="(todo, index) of optimisticTodos"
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
            v-if="rowErrors.get(todo.id)"
            class="mt-1 font-mono text-xs text-error"
          >
            {{ rowErrors.get(todo.id) }}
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
