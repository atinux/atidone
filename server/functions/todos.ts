import { z } from 'zod'
import { createError } from 'nuxt/server'
import { db, schema } from 'hub:db'
import { and, eq } from 'drizzle-orm'

// List todos for the current user
export const listTodos = defineQuery(async ({ event }) => {
  const { user } = await requireUserSession(event)

  return db.select().from(schema.todos).where(eq(schema.todos.userId, user.id))
})

// Insert a todo for the current user, also without JavaScript through `<NuxtForm>`
export const createTodo = defineForm(newTodoSchema, async ({ title }, { event, refresh }) => {
  const { user } = await requireUserSession(event)

  const todos = await db.insert(schema.todos).values({
    userId: user.id,
    title,
    createdAt: new Date()
  }).returning()

  refresh(listTodos)
  return todos[0]!
})

// Update a todo for the current user
export const toggleTodo = defineAction(z.object({
  id: z.number().int(),
  completed: z.boolean()
}), async ({ id, completed }, { event, refresh }) => {
  const { user } = await requireUserSession(event)

  const updatedTodos = await db.update(schema.todos).set({
    completed: completed ? 1 : 0
  }).where(and(
    eq(schema.todos.id, id),
    eq(schema.todos.userId, user.id)
  )).returning()

  const todo = updatedTodos[0]
  if (!todo) {
    throw createError({ status: 404, message: 'Todo not found' })
  }
  refresh(listTodos)
  return todo
})

// Delete a todo for the current user
export const deleteTodo = defineAction(z.object({
  id: z.number().int()
}), async ({ id }, { event, refresh }) => {
  const { user } = await requireUserSession(event)

  const deletedTodos = await db.delete(schema.todos).where(and(
    eq(schema.todos.id, id),
    eq(schema.todos.userId, user.id)
  )).returning()

  const deletedTodo = deletedTodos[0]
  if (!deletedTodo) {
    throw createError({ status: 404, message: 'Todo not found' })
  }
  refresh(listTodos)
  return deletedTodo
})
