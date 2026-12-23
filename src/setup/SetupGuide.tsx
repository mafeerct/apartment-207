import { useEffect } from 'react'
import { GuideSteps } from './GuideSteps'
import doorArt from './door.png'
import './setup.css'

/** The whole page: the door on one side, the note with the steps on the other. */
export default function SetupGuide() {
  useEffect(() => {
    document.title = 'make your own apartment'
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [])
  return (
    <div className="setup-root">
      <div className="setup-door" role="img" aria-label="the door of apartment 207, with a ginger cat waiting on the mat">
        <img className="wall" src={doorArt} alt="" />
        <img className="cat" src="/art/cat/sitFront.png" alt="" />
      </div>
      <main className="setup-note-side">
        <div className="setup">
          <header>
            <h1>make your own apartment</h1>
            <p className="setup-lede">
              it takes about 15 to 20 minutes, no coding required. only one of you sets it up, the other one just gets a link and a password to
              get in.
            </p>
          </header>
          <GuideSteps />
        </div>
      </main>
    </div>
  )
}
