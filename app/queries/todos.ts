import { defineQueryOptions } from '@pinia/colada'

export const todosQuery = defineQueryOptions({
  key: ['todos'],
  query: () => listTodos()
})
