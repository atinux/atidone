<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})

const toast = useToast()
const { data: todos } = await useServerQuery(listTodos)
const { title } = createTodo.fields
</script>

<template>
  <div class="flex flex-col gap-4">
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
        :loading="createTodo.pending"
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
            :class="[todo.completed ? 'line-through text-gray-500' : '']"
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
          :loading="toggleTodo.for(todo.id).pending"
          @update:model-value="toggleTodo.for(todo.id).execute({ id: todo.id, completed: $event })"
        />

        <UButton
          color="error"
          variant="soft"
          size="xs"
          icon="i-lucide-x"
          :loading="deleteTodo.for(todo.id).pending"
          @click="deleteTodo.for(todo.id).execute({ id: todo.id })"
        />
      </li>
    </ul>
  </div>
</template>
