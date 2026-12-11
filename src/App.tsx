import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { clearBadge } from './data/push'
import { Grain, SharedDefs } from './components/Atmosphere'
import { DoorNote } from './components/DoorNote'
import { ConnectionWhisper, NotifyToggle, SoundToggle, VisitorTag, WhoIsHome } from './components/HudControls'
import { supabase } from './data/supabaseClient'
import { AuthProvider, useAuth } from './data/Auth'
import { HomeDataProvider } from './data/HomeData'
import { SpotifyPlayerProvider } from './data/SpotifyPlayer'
import { SoundProvider } from './lib/audio'
import { Entrance } from './scenes/entrance/Entrance'
import { LivingRoom } from './scenes/living/LivingRoom'

type Scene = 'entrance' | 'living'

/** The hallway intro + the cat walking in is for a first visit, or a return after a week
 *  away (or after leaving the house). Otherwise you come straight home: the cat is already
 *  by the tree. Remembered in this browser only. */
const VISIT_KEY = 'apt222:lastVisit'
const WEEK = 7 * 24 * 60 * 60 * 1000
function cameRecently() {
  try {
    // not signed in on this device yet: always start at the door (hallway + knock + sign-in note)
    if (supabase && !localStorage.getItem('olch-auth')) return false
    const t = Number(localStorage.getItem(VISIT_KEY))
    return t > 0 && Date.now() - t < WEEK
  } catch {
    return false
  }
}
function rememberVisit(on: boolean) {
  try {
    if (on) localStorage.setItem(VISIT_KEY, String(Date.now()))
    else localStorage.removeItem(VISIT_KEY)
  } catch {
    /* private browsing */
  }
}

export function App() {
  return (
    <SoundProvider>
      <AuthProvider>
        <HomeDataProvider>
          {/* the music engine lives above every scene, so nothing in the room can interrupt it */}
          <SpotifyPlayerProvider>
            <House />
          </SpotifyPlayerProvider>
        </HomeDataProvider>
      </AuthProvider>
    </SoundProvider>
  )
}

function House() {
  // back from Spotify's sign-in page, or here within the last 7 days: straight into the living room
  const [scene, setScene] = useState<Scene>(() => (location.pathname === '/callback' || cameRecently() ? 'living' : 'entrance'))
  // the cat only walks in when you actually came through the door
  const [byTheDoor, setByTheDoor] = useState(false)
  useEffect(() => {
    // the red number on the app icon goes away whenever the house is open
    clearBadge()
    const onVisible = () => document.visibilityState === 'visible' && clearBadge()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])
  useEffect(() => {
    if (scene === 'living') rememberVisit(true)
  }, [scene])
  const { needsSignIn } = useAuth()

  return (
    <>
        <SharedDefs />
        <main className="app">
          {scene === 'entrance' ? <Entrance
              onEnter={() => {
                setByTheDoor(true)
                setScene('living')
              }}
            /> : <LivingRoom intro={byTheDoor} />}
          <AnimatePresence>
            {scene === 'living' && (
              <motion.div
                key="arrival"
                className="flood"
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 1.6, ease: 'easeOut' }}
                style={{ pointerEvents: 'none' }}
                aria-hidden
              />
            )}
          </AnimatePresence>
          {scene === 'living' && <WhoIsHome />}
          {/* the session ended while inside (expired, or signed out on another tab) */}
          <AnimatePresence>{scene === 'living' && needsSignIn && <DoorNote message="The fire's still warm. Sign in again to stay." />}</AnimatePresence>
          <div className="hud">
            {scene === 'living' && (
              <VisitorTag
                onLeave={() => {
                  rememberVisit(false) // leaving the house: next time starts at the door again
                  setScene('entrance')
                }}
              />
            )}
            <SoundToggle />
            <NotifyToggle />
          </div>
          <ConnectionWhisper />
          <Grain />
        </main>
    </>
  )
}
