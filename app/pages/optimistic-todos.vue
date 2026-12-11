<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})
const newTodo = ref('')

const toast = useToast()
const { user } = useUserSession()

// the same entry as /todos, so writes on either page show on both
const { data: todos, refresh } = await useServerQuery(listTodos)

function onError(err: unknown) {
  if (err instanceof FormInvalidError) {
    toast.add({ title: err.message, color: 'error' })
  }
  else {
    console.error(err)
    toast.add({ title: 'Unexpected Error', color: 'error' })
    // a failed write sends no data back, and the list may have changed, such as a todo deleted in another tab
    refresh()
  }
}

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
  ).catch(onError)
}

function toggle(todo: Todo) {
  toggleTodo({ id: todo.id, completed: !todo.completed }).updates(
    listTodos.withOverride(list => list.map(t => t.id === todo.id ? { ...t, completed: t.completed ? 0 : 1 } : t))
  ).catch(onError)
}

function remove(todo: Todo) {
  deleteTodo({ id: todo.id }).updates(
    listTodos.withOverride(list => list.filter(t => t.id !== todo.id))
  ).catch(onError)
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
        <span
          class="flex-1 font-medium"
          :class="{
            'text-gray-500': todo.completed || todo.id < 0,
            'line-through': todo.completed
          }"
        >{{ todo.title }}</span>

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
