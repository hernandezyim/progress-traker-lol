import { initializeApp } from 'firebase/app'
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, reauthenticateWithPopup, signInWithPopup, signInWithRedirect, signOut, type User,
} from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'

// Public web config: access is protected by Firestore security rules (each user only sees their own data).
const app = initializeApp({
  apiKey: 'AIzaSyC274ZWfncN9nhsp9oiGxhY2dJPhOXTLG8',
  authDomain: 'supro-lol-hub.firebaseapp.com',
  projectId: 'supro-lol-hub',
  storageBucket: 'supro-lol-hub.firebasestorage.app',
  messagingSenderId: '885843482832',
  appId: '1:885843482832:web:e3b703d6e3b876a23fe6d5',
})

export const auth = getAuth(app)
export const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})

export const login = async () => {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try {
    await signInWithPopup(auth, provider)
  } catch (e) {
    const code = (e as { code?: string }).code
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') await signInWithRedirect(auth, provider)
    else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') throw e
  }
}
export const logout = () => {
  sessionStorage.removeItem(TOKEN_KEY)
  return signOut(auth)
}
export const onUser = (cb: (u: User | null) => void) => onAuthStateChanged(auth, cb)

// ---- Google Drive access (read-only), requested only when the user opens Drive features ----
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly'
const TOKEN_KEY = 'supro_drive_token'

export function cachedDriveToken(): string | null {
  try {
    const t = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null')
    return t && t.exp > Date.now() ? t.token : null
  } catch {
    return null
  }
}

export async function connectDrive(): Promise<string> {
  const user = auth.currentUser
  if (!user) throw new Error('Inicia sesión primero')
  const provider = new GoogleAuthProvider()
  provider.addScope(DRIVE_SCOPE)
  provider.setCustomParameters({ login_hint: user.email || '' })
  const res = await reauthenticateWithPopup(user, provider)
  const token = GoogleAuthProvider.credentialFromResult(res)?.accessToken
  if (!token) throw new Error('Google no devolvió permiso de Drive')
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ token, exp: Date.now() + 55 * 60 * 1000 }))
  return token
}
