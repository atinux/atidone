import { defineHandler } from 'nuxt/server'
import { db, schema } from 'hub:db'
import { sql } from 'drizzle-orm'

export default defineHandler(async () => {
  // Count the total number of todos
  const result = await db.select({
    todos: sql<number>`count(*)`,
    users: sql<number>`count(distinct(${schema.todos.userId}))`
  }).from(schema.todos)

  return result[0]
})
