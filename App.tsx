import React from 'react';
import { AppProvider } from './store';
import { Experience } from './components/Experience';
import { UIOverlay } from './components/UIOverlay';
import { VisionController } from './components/VisionController';

function App() {
  return (
    <AppProvider>
      <div className="relative w-full h-screen overflow-hidden">
        <UIOverlay />
        <VisionController />
        <Experience />
      </div>
    </AppProvider>
  );
}

export default App;