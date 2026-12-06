import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { deleteApp, initializeApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth } from 'firebase/auth'
import { collection, connectFirestoreEmulator, doc, getDocFromServer, getFirestore, onSnapshot, orderBy, query, setDoc } from 'firebase/firestore'
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions'

function client(name) {
  const app = initializeApp({ projectId: 'demo-student-tasks', apiKey: 'demo-key' }, name)
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  const functions = getFunctions(app)
  connectFunctionsEmulator(functions, '127.0.0.1', 5001)
  return { app, auth, db, call: (name, data) => httpsCallable(functions, name)(data) }
}

function waitForTask(client, uid, title) {
  const tasks = query(collection(client.db, 'users', uid, 'tasks'), orderBy('createdAt', 'desc'))
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => settle(new Error('Realtime snapshot timed out')), 15000)
    const unsubscribe = onSnapshot(tasks, (snapshot) => {
      const task = snapshot.docs.find((document) => document.get('title') === title)
      if (task) settle(null, task.id)
    }, settle)
    function settle(error, id) {
      clearTimeout(timer)
      unsubscribe()
      if (error) reject(error)
      else resolve(id)
    }
  })
}

const codeIs = (code) => (error) => error.code === code
const register = async (client) => {
  const { user } = await createUserWithEmailAndPassword(client.auth, randomUUID() + '@example.test', randomUUID())
  return user.uid
}
const a = client('student-a')
const b = client('student-b')
const guest = client('guest')

try {
  const [uidA, uidB] = await Promise.all([register(a), register(b)])
  await assert.rejects(guest.call('createTask', { title: 'Denied' }), codeIs('functions/unauthenticated'))
  await assert.rejects(a.call('createTask', { title: ' ' }), codeIs('functions/invalid-argument'))
  const [liveId, created] = await Promise.all([
    waitForTask(a, uidA, 'Lab report'),
    a.call('createTask', { title: ' Lab report ' }),
  ])
  const id = created.data.id
  assert.equal(liveId, id)
  const task = doc(a.db, 'users', uidA, 'tasks', id)
  assert.equal((await getDocFromServer(task)).get('completed'), false)
  await assert.rejects(getDocFromServer(doc(b.db, task.path)), codeIs('permission-denied'))
  await assert.rejects(getDocFromServer(doc(guest.db, task.path)), codeIs('permission-denied'))
  await assert.rejects(setDoc(task, { completed: true }, { merge: true }), codeIs('permission-denied'))
  await assert.rejects(b.call('toggleTask', { id, completed: true, uid: uidA }), codeIs('functions/not-found'))
  await assert.rejects(b.call('deleteTask', { id, uid: uidA }), codeIs('functions/not-found'))
  assert.equal((await getDocFromServer(task)).get('completed'), false)
  await assert.rejects(a.call('toggleTask', { id, completed: 'yes' }), codeIs('functions/invalid-argument'))
  for (const completed of [true, false]) {
    await a.call('toggleTask', { id, completed })
    assert.equal((await getDocFromServer(task)).get('completed'), completed)
  }
  const other = (await b.call('createTask', { title: 'Read chapter' })).data.id
  const otherTask = doc(b.db, 'users', uidB, 'tasks', other)
  assert.equal((await getDocFromServer(otherTask)).get('title'), 'Read chapter')
  await assert.rejects(getDocFromServer(doc(a.db, otherTask.path)), codeIs('permission-denied'))
  await a.call('deleteTask', { id })
  assert.equal((await getDocFromServer(task)).exists(), false)
  await b.call('deleteTask', { id: other })
  console.log('Passed task operations, realtime updates, account isolation, and input validation.')
} finally {
  await Promise.all([a, b, guest].map(({ app }) => deleteApp(app)))
}
