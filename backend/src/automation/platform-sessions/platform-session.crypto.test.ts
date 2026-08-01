import assert from 'node:assert/strict'
import test from 'node:test'
import { AutomationOperationError } from '../automation-errors.js'
import { PlatformSessionCipher } from './platform-session.crypto.js'

test('encrypts and decrypts a platform storage state with AES-256-GCM', () => {
  const cipher = new PlatformSessionCipher('0123456789abcdef0123456789abcdef')
  const source = JSON.stringify({ cookies: [{ name: 'session', value: 'secret' }], origins: [] })
  const encrypted = cipher.encrypt(source)

  assert.notEqual(encrypted.encryptedState.toString('utf8'), source)
  assert.equal(encrypted.iv.length, 12)
  assert.equal(encrypted.authTag.length, 16)
  assert.equal(cipher.decrypt(encrypted), source)
})

test('rejects an invalid platform session encryption key', () => {
  assert.throws(
    () => new PlatformSessionCipher('short-key'),
    (error) => error instanceof AutomationOperationError
      && error.code === 'PLATFORM_SESSION_CONFIGURATION_ERROR',
  )
})

test('does not decrypt state modified after encryption', () => {
  const cipher = new PlatformSessionCipher('0123456789abcdef0123456789abcdef')
  const encrypted = cipher.encrypt('{"cookies":[]}')
  encrypted.encryptedState[0] = (encrypted.encryptedState[0] ?? 0) ^ 1
  assert.throws(() => cipher.decrypt(encrypted))
})
