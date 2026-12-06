import { useEffect, useState } from 'react'
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from './firebase'

const createTask = httpsCallable(functions, 'createTask')
const toggleTask = httpsCallable(functions, 'toggleTask')
const deleteTask = httpsCallable(functions, 'deleteTask')

export default function Dashboard({ user, account }) {
  const [tasks, setTasks] = useState(null)
  const [title, setTitle] = useState('')
  const [pending, setPending] = useState(null)
  const [readError, setReadError] = useState(false)
  const [writeError, setWriteError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)

  useEffect(() => {
    const ownTasks = collection(db, 'users', user.uid, 'tasks')
    return onSnapshot(query(ownTasks, orderBy('createdAt', 'desc')), (snapshot) => {
      setTasks(snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id })))
    }, () => {
      setTasks(null)
      setReadError(true)
    })
  }, [user.uid])

  async function run(operation, action) {
    setWriteError('')
    setPending(operation)
    try {
      await action()
    } catch (failure) {
      setWriteError(failure.code === 'functions/not-found'
        ? 'That task is no longer available.'
        : 'Could not save your change. Please try again.')
    } finally {
      setPending(null)
    }
  }

  function add(event) {
    event.preventDefault()
    if (!title.trim() || pending) return
    void run('create', async () => {
      await createTask({ title })
      setTitle('')
    })
  }

  const completed = tasks?.filter((task) => task.completed).length

  return (
    <div className="dashboard">
      <section className="account tasks" aria-labelledby="tasks-heading">
        <h1 id="tasks-heading">My tasks</h1>
        {tasks && <dl className="task-stats">
          <div><dt>Total</dt><dd>{tasks.length}</dd></div>
          <div><dt>Completed</dt><dd>{completed}</dd></div>
          <div><dt>Pending</dt><dd>{tasks.length - completed}</dd></div>
        </dl>}
        <form className="task-form" onSubmit={add}>
          <label>Task title<input value={title} maxLength={120} required onChange={(event) => setTitle(event.target.value)} /></label>
          <button className="primary" disabled={Boolean(pending) || !title.trim()}>{pending === 'create' ? 'Adding…' : 'Add task'}</button>
        </form>
        {readError && <p className="error" role="alert">Could not load your tasks. Refresh to try again.</p>}
        {writeError && <p className="error" role="alert">{writeError}</p>}
        {!readError && !tasks && <p className="task-note" role="status">Loading tasks…</p>}
        {tasks?.length === 0 && <p className="task-note">Your task list is empty.</p>}
        {tasks?.length > 0 && <ul className="task-list">
          {tasks.map((task) => <li key={task.id}>
            <label className="task-check">
              <input type="checkbox" checked={task.completed} disabled={Boolean(pending)}
                onChange={(event) => {
                  const completed = event.target.checked
                  void run(task.id, () => toggleTask({ id: task.id, completed }))
                }} />
              <span>{task.title}</span>
            </label>
            {confirmDelete === task.id ? <div className="task-actions">
              <button type="button" className="secondary" onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button type="button" className="primary" disabled={Boolean(pending)} onClick={() => {
                void run(task.id, async () => {
                  await deleteTask({ id: task.id })
                  setConfirmDelete(null)
                })
              }}>Confirm delete</button>
            </div> : <button type="button" className="secondary" disabled={Boolean(pending)}
              aria-label={`Delete ${task.title}`} onClick={() => setConfirmDelete(task.id)}>Delete</button>}
          </li>)}
        </ul>}
      </section>
      {account}
    </div>
  )
}
