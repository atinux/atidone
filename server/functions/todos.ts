import { z } from 'zod'
import { createError, getRequestURL } from 'nuxt/server'
import { db, schema } from 'hub:db'
import { and, eq } from 'drizzle-orm'

// List todos for the current user
export const listTodos = defineQuery(async ({ event }) => {
  const { user } = await requireUserSession(event)

  return db.select().from(schema.todos).where(eq(schema.todos.userId, user.id))
})

// Insert a todo for the current user, also without JavaScript through `<NuxtForm>`
export const createTodo = defineForm(newTodoSchema, async ({ title }, { event, refresh, redirect }) => {
  const { user } = await requireUserSession(event)

  const todos = await db.insert(schema.todos).values({
    userId: user.id,
    title,
    createdAt: new Date()
  }).returning()

  // without JavaScript the form posts to the page itself: redirect, so a reload does not post again.
  // calls from JavaScript go to `/_functions/…` and get the new list instead.
  const { pathname } = getRequestURL(event)
  if (!pathname.startsWith('/_functions/')) redirect(pathname)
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
