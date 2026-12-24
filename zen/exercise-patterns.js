export const EXERCISE_PATTERNS = [
  {
    id: 'long-exhale',
    name: 'Longer exhale',
    tab: 'Long exhale',
    ready: 'Sit comfortably and let your shoulders drop.',
    phases: [
      { key: 'inhale', label: 'Inhale', hint: 'Breathe in gently through your nose.', duration: 4 },
      { key: 'exhale', label: 'Exhale', hint: 'Let the air out slowly. No need to hold.', duration: 6 }
    ]
  },
  {
    id: 'belly-breath',
    name: 'Belly breathing',
    tab: 'Belly breath',
    ready: 'Place one hand on your chest and one on your belly.',
    phases: [
      { key: 'inhale', label: 'Inhale', hint: 'Feel your belly rise. Keep your chest soft.', duration: 4 },
      { key: 'exhale', label: 'Exhale', hint: 'Let your belly fall as you breathe out.', duration: 4 }
    ]
  },
  {
    id: 'muscle-release',
    name: 'Progressive muscle relaxation',
    tab: 'Muscle release',
    showSteps: true,
    ready: 'Breathe normally and skip any area that hurts.',
    phases: [
      { key: 'tense', label: 'Hands', hint: 'Make loose fists and keep breathing.', duration: 4 },
      { key: 'release', label: 'Hands', hint: 'Open your hands and let them rest.', duration: 6 },
      { key: 'tense', label: 'Shoulders', hint: 'Lift your shoulders slightly toward your ears.', duration: 4 },
      { key: 'release', label: 'Shoulders', hint: 'Let your shoulders drop.', duration: 6 },
      { key: 'tense', label: 'Feet', hint: 'Gently curl your toes.', duration: 4 },
      { key: 'release', label: 'Feet', hint: 'Relax your toes and notice the difference.', duration: 6 }
    ]
  }
];
