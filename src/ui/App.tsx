import { useEffect, useState } from 'preact/hooks'
import { Flow } from './Flow'
import { Home } from './Home'
import { Settings } from './Settings'
import { ToastHost } from './kit'

export type Route = { screen: 'home' } | { screen: 'settings' } | { screen: 'flow'; scheduleId?: string }

export function App() {
  const [route, setRoute] = useState<Route>({ screen: 'home' })
  useEffect(() => { window.scrollTo(0, 0) }, [route])
  const home = () => setRoute({ screen: 'home' })
  return (
    <>
      {route.screen === 'home' && <Home go={setRoute} />}
      {route.screen === 'settings' && <Settings onBack={home} />}
      {route.screen === 'flow' && <Flow key={route.scheduleId ?? 'new'} scheduleId={route.scheduleId} onExit={home} />}
      <ToastHost />
    </>
  )
}
