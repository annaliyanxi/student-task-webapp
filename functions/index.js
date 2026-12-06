const { initializeApp } = require('firebase-admin/app')
const { FieldValue, getFirestore } = require('firebase-admin/firestore')
const { HttpsError, onCall } = require('firebase-functions/v2/https')

initializeApp()
const db = getFirestore()

function ownTasks(request) {
  if (!request.auth?.uid) throw new HttpsError('unauthenticated', 'Sign in to manage tasks.')
  return db.collection('users').doc(request.auth.uid).collection('tasks')
}

function taskReference(tasks, id) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9]{20}$/.test(id)) {
    throw new HttpsError('invalid-argument', 'Invalid task ID.')
  }
  return tasks.doc(id)
}

async function requireOwnedTask(transaction, ref, uid) {
  const task = await transaction.get(ref)
  if (!task.exists || task.get('ownerId') !== uid) {
    throw new HttpsError('not-found', 'Task is unavailable.')
  }
}

exports.createTask = onCall(async (request) => {
  const tasks = ownTasks(request)
  const title = typeof request.data?.title === 'string' ? request.data.title.trim() : ''
  if (title.length < 1 || title.length > 120) {
    throw new HttpsError('invalid-argument', 'Enter a task title between 1 and 120 characters.')
  }
  const ref = await tasks.add({
    title,
    ownerId: request.auth.uid,
    completed: false,
    createdAt: FieldValue.serverTimestamp(),
  })
  return { id: ref.id }
})

exports.toggleTask = onCall(async (request) => {
  const ref = taskReference(ownTasks(request), request.data?.id)
  const completed = request.data?.completed
  if (typeof completed !== 'boolean') {
    throw new HttpsError('invalid-argument', 'Invalid completion status.')
  }
  await db.runTransaction(async (transaction) => {
    await requireOwnedTask(transaction, ref, request.auth.uid)
    transaction.update(ref, { completed })
  })
  return { completed }
})

exports.deleteTask = onCall(async (request) => {
  const ref = taskReference(ownTasks(request), request.data?.id)
  await db.runTransaction(async (transaction) => {
    await requireOwnedTask(transaction, ref, request.auth.uid)
    transaction.delete(ref)
  })
  return { deleted: true }
})
