import React from 'react'
import ReactDOM from 'react-dom/client'
import App, { DoorDisplay, SignageStage } from './DoorDisplaySignage.tsx'
import { useCareSignDevice } from '@/lib/caresign'

function LiveSignage() {
  const data = useCareSignDevice();
  return (
    <SignageStage>
      <DoorDisplay variant="doctor" {...data} />
    </SignageStage>
  );
}

const Router = () => {
  const isLive = 
    window.location.hostname === 'caresign.careinn.com' ||
    window.location.pathname === '/live' || 
    window.location.search.includes('live');
  return isLive ? <LiveSignage /> : <App />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router />
  </React.StrictMode>,
)
