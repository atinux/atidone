<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})

const toast = useToast()
const { user } = useUserSession()

// the same entry as /todos, so writes on either page show on both
const { data: todos } = await useServerQuery(listTodos)
const { title } = createTodo.fields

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
  <div class="flex flex-col gap-4">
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
          class="w-full"
          placeholder="Make a Nuxt demo"
          autocomplete="off"
          autofocus
        />
      </UFormField>

      <!-- @mousedown.prevent keeps the focus in the input, ready for the next todo -->
      <UButton
        type="submit"
        icon="i-lucide-plus"
        @mousedown.prevent
      />
    </NuxtForm>

    <ul class="divide-y divide-gray-200 dark:divide-gray-800">
      <li
        v-for="todo of todos"
        :key="todo.id"
        class="flex items-center gap-4 py-2"
      >
        <div class="flex-1">
          <span
            class="font-medium"
            :class="{
              'text-gray-500': todo.completed || todo.id < 0,
              'line-through': todo.completed
            }"
          >{{ todo.title }}</span>
          <p
            v-if="toggleTodo.for(todo.id).error || deleteTodo.for(todo.id).error"
            class="text-sm text-error"
          >
            {{ toggleTodo.for(todo.id).error?.message ?? deleteTodo.for(todo.id).error?.message }}
          </p>
        </div>

        <USwitch
          :model-value="Boolean(todo.completed)"
          :disabled="todo.id < 0"
          @update:model-value="toggle(todo)"
        />

        <UButton
          color="error"
          variant="soft"
          size="xs"
          icon="i-lucide-x"
          :disabled="todo.id < 0"
          @click="remove(todo)"
        />
      </li>
    </ul>
  </div>
</template>
