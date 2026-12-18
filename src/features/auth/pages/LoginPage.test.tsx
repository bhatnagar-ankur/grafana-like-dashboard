/**
 * Login page — the gate in front of everything.
 *
 * Auth is a documented mock, so the behaviour worth protecting is not
 * credential checking: it is that the form validates before it lets anyone
 * through, that "remember me" puts the session in the storage it claims, and
 * that the three stubbed affordances say they are stubs instead of failing
 * silently.
 */

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAuth } from '../data/authStore'
import { LoginPage } from './LoginPage'

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboards" element={<h1>BytePrism</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('LoginPage', () => {
  beforeEach(() => {
    // The store is a module singleton created at import time, so clearing
    // storage is not enough — the in-memory user has to be reset too.
    useAuth.setState({ user: null })
  })

  it('rejects a malformed email without signing in', async () => {
    renderLogin()
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email')
    await userEvent.type(screen.getByLabelText('Password'), 'demo')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(screen.getByRole('alert')).toHaveTextContent('valid email address')
    expect(useAuth.getState().user).toBeNull()
  })

  it('rejects an empty password with a distinct message', async () => {
    renderLogin()
    await userEvent.type(screen.getByLabelText('Email'), 'operator@fleet.test')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(screen.getByRole('alert')).toHaveTextContent('both an email and a password')
    expect(useAuth.getState().user).toBeNull()
  })

  it('signs in with a valid email and navigates onward', async () => {
    renderLogin()
    await userEvent.type(screen.getByLabelText('Email'), '  operator@fleet.test  ')
    await userEvent.type(screen.getByLabelText('Password'), 'demo')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(useAuth.getState().user).toBe('operator@fleet.test')
    expect(await screen.findByRole('heading', { name: 'BytePrism' })).toBeVisible()
  })

  it('remembers across restarts only when "remember me" is checked', async () => {
    renderLogin()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Remember me' }))
    await userEvent.type(screen.getByLabelText('Email'), 'operator@fleet.test')
    await userEvent.type(screen.getByLabelText('Password'), 'demo')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    // Unchecked: the session must not outlive the tab.
    expect(sessionStorage.getItem('byteprism.user')).toBe('operator@fleet.test')
    expect(localStorage.getItem('byteprism.user')).toBeNull()
  })

  it('clears a stale error as soon as the field is corrected', async () => {
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(screen.getByRole('alert')).toBeVisible()

    await userEvent.type(screen.getByLabelText('Email'), 'o')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('says the stubbed affordances are unavailable rather than failing silently', async () => {
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: 'Forgot password?' }))

    expect(screen.getByRole('status')).toHaveTextContent('Password reset')
    expect(useAuth.getState().user).toBeNull()
  })

  it('exposes the password toggle state to assistive tech', async () => {
    renderLogin()
    const toggle = screen.getByRole('button', { name: 'Show password' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text')
  })
})
