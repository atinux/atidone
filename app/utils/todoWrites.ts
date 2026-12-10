// Each todo write sends back the list it read, and the page keeps the list from the write that
// started last, even when that write read the list before another one committed. The same goes for
// a page load or refetch still in flight while a write lands. So count writes for the whole app,
// across page remounts, and refetch the list once after anything overlapped. A write that starts
// during that refetch overlaps it too, and its own refetch cancels the older one.
let writes = 0
let refetches = 0
let overlapped = false

function startTodoWrite() {
  if (writes++ || refetches) overlapped = true
}

async function endTodoWrite() {
  if (--writes === 0 && overlapped) {
    overlapped = false
    refetches++
    await refreshNuxtData(listTodos().key).finally(() => refetches--)
  }
}

/** Run a todo action as a counted write. */
export async function trackTodoWrite<T>(write: () => Promise<T>) {
  startTodoWrite()
  try {
    return await write()
  }
  finally {
    await endTodoWrite()
  }
}

/** Call before loading the list: a load that starts while writes are pending may read before they commit. */
export function trackTodoListLoad() {
  if (writes) overlapped = true
}

// `<NuxtForm>` runs the create, so follow its pending state; once, for the app, so a create
// started before a page remount is still counted
if (import.meta.client) {
  // a create from another page can already be pending when this file first loads
  if (createTodo.pending) startTodoWrite()
  watch(() => createTodo.pending, pending => pending ? startTodoWrite() : endTodoWrite())
}
