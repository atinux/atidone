<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})

const toast = useToast()

const { data: todos, refresh } = await useServerQuery(listTodos)
const { title } = createTodo.fields
const titleInput = useTemplateRef('title-input')

// Each write sends back the list it read, and the page keeps the list from the write that started
// last. That write may have read before an earlier one committed, so refetch once overlapping writes
// finish. A write that starts during that refetch overlaps it too: refetch again after it, which
// also cancels the older refetch.
let writes = 0
let refetches = 0
let overlapped = false
function startWrite() {
  if (writes++ || refetches) overlapped = true
}
async function endWrite() {
  if (--writes === 0 && overlapped) {
    overlapped = false
    refetches++
    await refresh().finally(() => refetches--)
  }
}
// immediate, so a creation still pending from before this page mounted is counted, and since the
// page's own load may have read the list before it committed, it gets a refetch when it ends
watch(() => createTodo.pending, (pending, wasPending) => {
  if (pending && wasPending === undefined) overlapped = true
  if (pending) startWrite()
  else if (wasPending) endWrite()
}, { immediate: true })

function onCreated(todo: Todo) {
  toast.add({ title: `Todo "${todo.title}" created.` })
  // clicking the button moves focus away from the input
  titleInput.value?.inputRef?.focus()
}

// field issues show under the input; this is for a failed request, such as an expired session
function onCreateError(err: unknown) {
  console.error(err)
  toast.add({ title: 'Unexpected Error', color: 'error' })
}

async function toggle(todo: Todo, completed: boolean) {
  const action = toggleTodo.for(todo.id)
  startWrite()
  const ok = await action.execute({ id: todo.id, completed }).finally(endWrite)
  if (!ok) {
    toast.add({ title: action.error!.message, color: 'error' })
  }
}

async function remove(todo: Todo) {
  const action = deleteTodo.for(todo.id)
  startWrite()
  if (await action.execute({ id: todo.id }).finally(endWrite)) {
    toast.add({ title: `Todo "${todo.title}" deleted.` })
  }
  else {
    toast.add({ title: action.error!.message, color: 'error' })
  }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <!-- works without JavaScript: the page posts to itself and renders the issues -->
    <NuxtForm
      :form="createTodo"
      :preflight="newTodoSchema"
      class="flex items-start gap-2"
      @success="onCreated"
      @error="onCreateError"
    >
      <UFormField
        :error="title.issues()?.[0]?.message"
        class="flex-1"
      >
        <UInput
          ref="title-input"
          v-bind="title.as('text')"
          class="w-full"
          placeholder="Make a Nuxt demo"
          autocomplete="off"
          autofocus
        />
      </UFormField>

      <UButton
        type="submit"
        icon="i-lucide-plus"
        :loading="createTodo.pending"
      />
    </NuxtForm>

    <ul class="divide-y divide-gray-200 dark:divide-gray-800">
      <li
        v-for="todo of todos"
        :key="todo.id"
        class="flex items-center gap-4 py-2"
      >
        <span
          class="flex-1 font-medium"
          :class="[todo.completed ? 'line-through text-gray-500' : '']"
        >{{ todo.title }}</span>

        <USwitch
          :model-value="Boolean(todo.completed)"
          :loading="toggleTodo.for(todo.id).pending"
          @update:model-value="toggle(todo, $event)"
        />

        <UButton
          color="error"
          variant="soft"
          size="xs"
          icon="i-lucide-x"
          :loading="deleteTodo.for(todo.id).pending"
          @click="remove(todo)"
        />
      </li>
    </ul>
  </div>
</template>
