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
  },
  {
    id: 'teeth-tracing',
    name: 'Teeth tracing',
    tab: 'Teeth trace',
    showSteps: true,
    singleRound: true,
    ready: 'Keep your jaw soft and breathe normally.',
    phases: [
      { key: 'settle', label: 'Settle', hint: 'Close your lips gently. Keep your jaw loose and teeth slightly apart.', duration: 8 },
      { key: 'position', label: 'Position', hint: 'Bring the tip of your tongue to the back left upper tooth.', duration: 3 },
      { key: 'trace', label: 'Upper teeth', hint: 'Trace the inside of the upper teeth, slowly from left to right.', duration: 25 },
      { key: 'trace', label: 'Upper teeth', hint: 'Reverse and trace back from right to left.', duration: 25 },
      { key: 'trace', label: 'Lower teeth', hint: 'Move to the back left lower tooth and trace slowly to the right.', duration: 25, optional: true },
      { key: 'trace', label: 'Lower teeth', hint: 'Trace back along the inside of the lower teeth, right to left.', duration: 25, optional: true },
      { key: 'rest', label: 'Rest', hint: 'Let your tongue rest and breathe calmly.', duration: 40 }
    ]
  },
  {
    id: 'roof-of-mouth',
    name: 'Roof-of-mouth sweep',
    tab: 'Tongue sweep',
    showSteps: true,
    singleRound: true,
    ready: 'Keep your jaw relaxed and use comfortable pressure.',
    phases: [
      { key: 'position', label: 'Position', hint: 'Place the tip of your tongue just behind your top front teeth.', duration: 3 },
      ...Array.from({ length: 4 }, (_, i) => ({
        key: 'sweep',
        label: `Circle ${i + 1}`,
        hint: 'Sweep your tongue slowly in one circle across the roof of your mouth.',
        duration: 12
      })),
      ...Array.from({ length: 3 }, (_, i) => [
        { key: 'press', label: `Press ${i + 1}`, hint: 'Press your tongue against the roof without straining.', duration: 5 },
        { key: 'release', label: 'Release', hint: 'Let your tongue melt toward the floor of your mouth.', duration: 12 }
      ]).flat(),
      { key: 'rest', label: 'Rest', hint: 'Breathe normally and notice how you feel.', duration: 30 }
    ]
  }
];
