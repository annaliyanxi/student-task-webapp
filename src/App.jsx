import { useEffect, useState } from 'react'
import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { auth } from './firebase'
import Dashboard from './Dashboard'
import './App.css'

const errors = {
  'auth/email-already-in-use': 'An account already exists for this email. Sign in instead.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/invalid-credential': 'Check your email and password and try again.',
  'auth/user-not-found': 'Check your email and password and try again.',
  'auth/wrong-password': 'Check your email and password and try again.',
  'auth/weak-password': 'Choose a password with at least 6 characters.',
  'auth/network-request-failed': 'Could not reach the sign-in service. Check your connection and try again.',
  'auth/too-many-requests': 'Too many attempts. Try again later.',
}

function AuthForm() {
  const [register, setRegister] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const authenticate = register ? createUserWithEmailAndPassword : signInWithEmailAndPassword
    setError('')
    setBusy(true)
    try {
      await authenticate(auth, data.get('email').trim(), data.get('password'))
    } catch (failure) {
      setError(errors[failure.code] ?? 'Authentication failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="account" aria-labelledby="account-heading">
      <h2 id="account-heading">{register ? 'Create your account' : 'Sign in'}</h2>
      <form onSubmit={submit}>
        <label>Email<input type="email" name="email" autoComplete="email" required /></label>
        <label>Password
          <input key={String(register)} type="password" name="password" required
            autoComplete={register ? 'new-password' : 'current-password'}
            minLength={register ? 6 : undefined}
            aria-describedby={register ? 'password-hint' : undefined} />
        </label>
        {register && <small id="password-hint">Use at least 6 characters.</small>}
        {error && <p role="alert" className="error">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <button type="button" className="secondary" disabled={busy} onClick={() => {
        setRegister(!register)
        setError('')
      }}>{register ? 'Already have an account? Sign in' : 'New here? Create an account'}</button>
    </section>
  )
}

function Account({ user }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function exit() {
    setError('')
    setBusy(true)
    try {
      await signOut(auth)
    } catch {
      setError('Could not sign out. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="account" aria-labelledby="signed-in-heading">
      <h2 id="signed-in-heading">Your account</h2>
      <p className="identity">{user.email}</p>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="button" className="primary" disabled={busy} onClick={exit}>
        {busy ? 'Signing out…' : 'Sign out'}
      </button>
    </section>
  )
}

export default function App() {
  const [user, setUser] = useState(undefined)
  useEffect(() => onAuthStateChanged(auth, setUser), [])

  return (
    <main className="workspace">
      <div className="brand"><span aria-hidden="true">✓</span> Student Tasks</div>
      {user ? <Dashboard key={user.uid} user={user} account={<Account user={user} />} /> : <div className="layout">
        <section className="welcome" aria-labelledby="welcome-title">
          <h1 id="welcome-title">Organize your coursework.</h1>
          <p>Keep track of assignments, lab work and study tasks in one place.</p>
        </section>
        {user === undefined ? <p className="account" role="status">Checking your session…</p>
          : <AuthForm />}
      </div>}
    </main>
  )
}
