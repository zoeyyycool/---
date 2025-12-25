import React from 'react';

export enum ViewMode {
  TREE = 'TREE',
  SCATTER = 'SCATTER',
  FOCUS = 'FOCUS'
}

export enum HandGesture {
  NONE = 'None',
  CLOSED_FIST = 'Closed_Fist',
  OPEN_PALM = 'Open_Palm',
  POINTING_UP = 'Pointing_Up',
  THUMB_DOWN = 'Thumb_Down',
  THUMB_UP = 'Thumb_Up',
  VICTORY = 'Victory',
  ILOVEYOU = 'ILoveYou'
}

export interface Photo {
  id: string;
  url: string;
  position: [number, number, number]; // [x, y, z] used for Tree mode
  scatterPosition: [number, number, number]; // [x, y, z] used for Scatter mode
  rotation: [number, number, number];
}

export interface AppState {
  mode: ViewMode;
  sceneRotation: { x: number; y: number };
  title: string;
  photos: Photo[];
  bgmUrl: string | null;
  focusedPhotoId: string | null;
  cameraRotation: { x: number; y: number }; // Controlled by hand movement
  isWebcamEnabled: boolean;
  gesture: HandGesture;
}

export type AppAction =
  | { type: 'SET_MODE'; payload: ViewMode }
  | { type: 'ROTATE_SCENE'; payload: { x: number; y: number } } // Additive rotation
  | { type: 'SET_TITLE'; payload: string }
  | { type: 'ADD_PHOTO'; payload: string } 
  | { type: 'SET_BGM'; payload: string }
  | { type: 'FOCUS_PHOTO'; payload: string | null }
  | { type: 'UPDATE_CAMERA_ROTATION'; payload: { x: number; y: number } }
  | { type: 'TOGGLE_WEBCAM'; payload: boolean }
  | { type: 'SET_GESTURE'; payload: HandGesture };