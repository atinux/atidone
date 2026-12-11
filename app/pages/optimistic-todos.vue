<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})
const newTodo = ref('')

const toast = useToast()
const { user } = useUserSession()

// the same entry as /todos, so writes on either page show on both
const { data: todos } = await useServerQuery(listTodos)

// Each write shows its change at once. The response sends `listTodos` back, and its data replaces
// the change in the same render; a failure removes only this write's change.

// a negative id marks a todo the server hasn't saved yet
let nextTemporaryId = 0
function addTodo(title: string) {
  if (!title.trim()) return
  // let the user enter new todos right away!
  newTodo.value = ''
  const id = --nextTemporaryId
  createTodo({ title }).updates(
    listTodos.withOverride(list => [...list, { id, title, completed: 0, createdAt: new Date(), userId: user.value!.id }])
  ).catch((err) => {
    if (!(err instanceof FormInvalidError)) console.error(err)
    toast.add({ title: err instanceof FormInvalidError ? err.message : 'Unexpected Error', color: 'error' })
  })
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
  <form
    class="flex flex-col gap-4"
    @submit.prevent="addTodo(newTodo)"
  >
    <div class="flex items-center gap-2">
      <UInput
        v-model="newTodo"
        name="todo"
        class="flex-1"
        placeholder="Make a Nuxt demo"
        autocomplete="off"
        autofocus
        :ui="{ base: 'flex-1' }"
      />

      <UButton
        type="submit"
        icon="i-lucide-plus"
        :disabled="newTodo.trim().length === 0"
      />
    </div>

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
  </form>
</template>
