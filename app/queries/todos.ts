import { defineQueryOptions } from '@pinia/colada'

export const todosQuery = defineQueryOptions({
  key: ['todos'],
  query: () => listTodos(),
  // writes on /todos don't update this cache, so fetch again whenever the page mounts
  refetchOnMount: 'always'
})
