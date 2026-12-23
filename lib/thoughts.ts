import type { Distraction } from './types';

export const DISTRACTIONS: Distraction[] = ['idea', 'message', 'person', 'mood'];

export const DISTRACTION_LABEL: Record<Distraction, string> = {
  idea: 'A thought',
  message: 'A message or alert',
  person: 'Another person',
  mood: 'Bored or stuck',
};
