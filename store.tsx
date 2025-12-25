import React, { createContext, useContext, useReducer, Dispatch } from 'react';
import { AppState, AppAction, ViewMode, HandGesture, Photo } from './types';
import * as THREE from 'three';

const initialState: AppState = {
  mode: ViewMode.TREE,
  sceneRotation: { x: 0, y: 0 },
  title: "Merry Christmas",
  photos: [],
  bgmUrl: null,
  focusedPhotoId: null,
  cameraRotation: { x: 0, y: 0 },
  isWebcamEnabled: false,
  gesture: HandGesture.NONE,
};

// Helper to generate positions that look like ornaments on the tree
const generateOrnamentPosition = (): [number, number, number] => {
  // Tree Dimensions matching Particles.tsx approximate shape
  // Top is around 7.5, Foliage bottom is around -8 to -12.
  // We place ornaments roughly between -9 and 6.
  const minH = -9;
  const maxH = 6;
  
  const y = minH + Math.random() * (maxH - minH);

  // Cone radius math
  // Normalized height (0 at bottom, 1 at top)
  const normH = (y - minH) / (maxH - minH);
  
  // Max radius at bottom is roughly 10-11 in particles, we use 9.5 to sit nicely
  const maxR = 9.5;
  const minR = 1.0; // At the very top
  
  // Linear cone interpolation
  const r = maxR * (1 - normH) + minR * normH;
  
  // Add a little randomness to radius depth so they aren't all perfectly aligned
  const finalR = r + (Math.random() * 1.5 - 0.5);

  const theta = Math.random() * Math.PI * 2;
  
  return [
    finalR * Math.cos(theta),
    y,
    finalR * Math.sin(theta)
  ];
};

// Helper to generate a random position in a large sphere for scatter mode
const generateScatterPosition = (): [number, number, number] => {
    // WIDER DISTRIBUTION for photos
    // Radius 80 to 180 (Deep Mid-ground)
    // Ensures photos float comfortably in the expanded space
    const r = 80 + Math.random() * 100;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1); // Uniform sphere distribution

    return [
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
    ];
};

const reducer = (state: AppState, action: AppAction): AppState => {
  switch (action.type) {
    case 'SET_MODE':
      const isSwitchingToTree = action.payload === ViewMode.TREE;
      return { 
          ...state, 
          mode: action.payload,
          focusedPhotoId: null,
          // If switching back to Tree, reset all rotations to 0 (upright/front)
          // otherwise keep the current rotation (e.g. if just scattering)
          sceneRotation: isSwitchingToTree ? { x: 0, y: 0 } : state.sceneRotation,
          cameraRotation: isSwitchingToTree ? { x: 0, y: 0 } : state.cameraRotation
      };
    case 'ROTATE_SCENE':
      return { 
          ...state, 
          sceneRotation: { 
              x: state.sceneRotation.x + action.payload.x, 
              y: state.sceneRotation.y + action.payload.y 
          } 
      };
    case 'SET_TITLE':
      return { ...state, title: action.payload };
    case 'ADD_PHOTO':
      const newPhoto: Photo = {
        id: crypto.randomUUID(),
        url: action.payload,
        position: generateOrnamentPosition(), // Tree Position
        scatterPosition: generateScatterPosition(), // Scatter Position
        // Slight random rotation for natural look on tree
        rotation: [
            (Math.random() - 0.5) * 0.2, 
            (Math.random() - 0.5) * 0.2, 
            (Math.random() - 0.5) * 0.1
        ]
      };
      return { ...state, photos: [...state.photos, newPhoto] };
    case 'SET_BGM':
      return { ...state, bgmUrl: action.payload };
    case 'FOCUS_PHOTO':
      // If payload is present, go to FOCUS mode.
      // If payload is null, default back to SCATTER mode (standard behavior for "closing" a photo).
      return { 
        ...state, 
        focusedPhotoId: action.payload,
        mode: action.payload ? ViewMode.FOCUS : state.mode === ViewMode.TREE ? ViewMode.TREE : ViewMode.SCATTER 
      };
    case 'UPDATE_CAMERA_ROTATION':
      return { ...state, cameraRotation: action.payload };
    case 'TOGGLE_WEBCAM':
      return { ...state, isWebcamEnabled: action.payload };
    case 'SET_GESTURE':
      return { ...state, gesture: action.payload };
    default:
      return state;
  }
};

const AppContext = createContext<{ state: AppState; dispatch: Dispatch<AppAction> } | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, initialState);
  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppStore = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useAppStore must be used within AppProvider");
  return context;
};