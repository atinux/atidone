import { z } from 'zod'

// used by `createTodo` on the server and for client-side validation in the browser
export const newTodoSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(100)
})
