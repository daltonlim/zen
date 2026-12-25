const step = (label, hint, duration, key = 'move') => ({ label, hint, duration, key });
const inBreath = (hint, seconds = 4) => step('Inhale', hint, seconds, 'inhale');
const outBreath = (hint, seconds = 6) => step('Exhale', hint, seconds, 'exhale');
const noseOut = () => outBreath('Breathe slowly out through your nose.');
const mouthOut = () => outBreath('Breathe gently out through your mouth.');
const sigh = () => outBreath('Let the breath out through your mouth in a soft sigh.');
const rest = (seconds = 5) => step('Rest', 'Let your face soften and breathe normally.', seconds);
const nasalBreath = (hint) => [inBreath(hint), noseOut()];
const mouthSigh = (hint = 'Breathe in gently through your nose.') => [inBreath(hint), sigh()];
const movement = (id, name, phases) => ({
  id, name, phases, singleRound: true, showSteps: true,
  ready: 'Keep movements gentle. Breathe comfortably without forcing the count.'
});
const reflection = (id, name, steps) => ({
  id, name, selfPaced: true, showSteps: true,
  ready: 'Take as much time as you need. Go to the next step when you’re ready.',
  phases: steps.map(([label, hint]) => step(label, hint, 1))
});

export const REEL_GROUPS = [
  {
    name: 'Breathing & movement',
    patterns: [
      movement('lips-kiss-smile', 'Tuck, kiss & smile', [
        step('Alternate', 'Gently alternate between tucking your lips in and making a kissing face.', 15),
        ...nasalBreath('Settle into whichever pose feels comfortable. Breathe in through your nose.'),
        ...nasalBreath('Tuck your lips again, add a small smile, and breathe in through your nose.'),
        inBreath('Smile normally and breathe in through your nose.'),
        mouthOut(),
        inBreath('Keep the soft smile for one more nasal inhale.'),
        mouthOut()
      ]),
      movement('puffed-lip-palate', 'Puffed lip, tucked lips & palate', [
        step('Try the poses', 'Gently push your lip out, then tuck it in.', 8),
        ...nasalBreath('Let your lips settle comfortably and take a nasal breath.'),
        ...nasalBreath('Push your lip out again and breathe in through your nose.'),
        ...nasalBreath('Tuck both lips in gently and take another nasal inhale.'),
        ...mouthSigh('Rest your tongue on the roof of your mouth and inhale gently.'),
        ...mouthSigh('Repeat with your tongue resting on the roof of your mouth.')
      ]),
      movement('cheek-air-pocket', 'Air pocket from cheek to cheek', [
        step('Left cheek', 'Gently puff your left cheek. Let the right cheek stay relaxed.', 7),
        step('Right cheek', 'Move the air pocket to your right cheek, then back to the left.', 10),
        ...nasalBreath('Keep a small air pocket in your left cheek and inhale through your nose.'),
        ...nasalBreath('Move the air to your right cheek and inhale through your nose.'),
        ...mouthSigh('Let your cheeks soften and breathe in through your nose.'), ...mouthSigh()
      ]),
      movement('both-cheeks', 'Air pocket: both-cheeks variation', [
        step('Lips', 'Gently puff your upper lip, then move the air to your lower lip.', 12),
        ...nasalBreath('Move the air from your lower lip to your left cheek and inhale through your nose.'),
        ...nasalBreath('Move the air to your right cheek and inhale through your nose.'),
        inBreath('Let both cheeks puff softly and breathe in through your nose.'),
        outBreath('Let the air out through a small opening in your lips.')
      ]),
      movement('one-sided-smiles', 'One-sided smiles & tongue tip', [
        step('Try both sides', 'Smile softly on just the right side, then just the left.', 10),
        ...nasalBreath('Smile on the right and inhale gently through your nose.'),
        ...nasalBreath('Smile on the left and inhale gently through your nose.'),
        ...nasalBreath('Touch your tongue tip to the roof of your mouth and take a slow nasal inhale.'),
        inBreath('Take one more gentle inhale with your tongue tip on the roof.'),
        outBreath('Exhale through your mouth and gently stick out your tongue.')
      ]),
      movement('tongue-cheeks', 'Tongue on palate, then cheeks', [
        inBreath('Rest your tongue on the roof of your mouth and inhale gently through your mouth.'),
        outBreath('Let the breath out comfortably.'),
        ...nasalBreath('Touch your tongue to the inside of your right cheek and inhale through your nose.'),
        ...nasalBreath('Move your tongue to your left cheek and take a nasal inhale.'),
        inBreath('Relax your tongue. If comfortable, close your eyes and inhale through your nose.'),
        mouthOut()
      ]),
      movement('tongue-cheeks-left', 'Tongue and cheeks: left-first variation', [
        inBreath('Put your tongue behind your teeth and breathe in through your mouth.'),
        outBreath('Breathe out comfortably.'),
        inBreath('Keep your tongue behind your teeth and take another mouth inhale.'),
        outBreath('Let the breath out comfortably.'),
        ...nasalBreath('Move your tongue to your left cheek and inhale through your nose.'),
        ...nasalBreath('Move your tongue to your right cheek and inhale through your nose.'),
        ...mouthSigh('Relax your tongue and inhale through your nose. Pause briefly only if it feels natural; there’s no count to match.')
      ]),
      movement('tongue-mouth-sweep', 'Tongue sweep around the mouth', [
        step('Front of teeth', 'Sweep your tongue along the front of your upper teeth, then the lower teeth.', 15),
        step('Behind teeth', 'Sweep behind the upper teeth, then behind the lower teeth.', 15),
        step('Cheeks', 'Run your tongue gently around the inside of your cheeks and mouth.', 15),
        step('Notice', 'Let your tongue rest. Notice whether your mouth is watering.', 6)
      ]),
      movement('shoulder-forehead-smile', 'Shoulders, forehead & soft smile', [
        inBreath('Raise your shoulders gently as you breathe in through your nose.'),
        outBreath('Drop your shoulders as you breathe out through your mouth.'),
        ...nasalBreath('Soften your forehead and take another gentle breath.'),
        ...mouthSigh('Smile softly at the corners of your mouth. Close your eyes if comfortable and inhale through your nose.')
      ]),
      movement('release-held-tension', 'Release tension you’re already holding', [
        step('Notice', 'Without moving yet, notice where your tongue is resting.', 6),
        step('Soften', 'Release your tongue, unclench your jaw, and let your shoulders drop.', 10),
        ...mouthSigh(), rest()
      ]),
      movement('shitali', 'Shitali (cooling breath)', [
        step('Get ready', 'Roll your tongue only if it comes easily. If it doesn’t, return to normal breathing or try a different exercise.', 6),
        ...Array.from({ length: 4 }, () => [
          inBreath('Breathe in gently through the roll in your tongue.'),
          noseOut()
        ]).flat(), rest()
      ])
    ]
  },
  {
    name: 'Sensory attention & imagery',
    patterns: [
      reflection('three-senses', 'Three sounds, three objects & clothing', [
        ['Sounds', 'Find three sounds around you. Take your time.'],
        ['Objects', 'Look away from the screen and find three objects. Name them silently if you like.'],
        ['Clothing', 'Notice how fabric feels against your torso and what you can feel around your feet.'],
        ['Check in', 'Take a comfortable breath in through your nose, then exhale. Do you feel more present than when you started?']
      ]),
      reflection('thumb-index', 'Thumb–index attention switch', [
        ['Texture', 'Rub your thumb and index finger together. Notice the texture and ridges.'],
        ['Thumb', 'Pay attention to what the thumb feels.'],
        ['Index finger', 'Keep the movement the same and switch attention to what the index finger feels.']
      ]),
      reflection('fingertip-coordination', 'Fingertip coordination', [
        ['Fingertips', 'Touch all your fingertips to your thumb. Lift them one at a time from pinky toward index, leaving the index touching.'],
        ['Ridges', 'Rub your index finger and thumb together. Notice their ridges.'],
        ['Reverse', 'Reverse the direction you’re rubbing and take one slow, comfortable breath.']
      ]),
      movement('ear-tapping', 'Cover ears & tap lightly', [
        step('Get ready', 'Cup your palms lightly over your ears without pressing.', 5),
        step('Tap lightly', 'Tap softly and rhythmically with your fingertips near the base of your skull. Stop if it feels uncomfortable.', 18),
        step('Notice', 'Remove your hands and notice what changes, if anything.', 8)
      ]),
      reflection('ocean-imagery', 'Inner voice & ocean imagery', [
        ['Inner voice', 'Silently shout your name, then whisper it in your head.'],
        ['Ocean', 'Close your eyes if comfortable. Imagine walking into the ocean on a hot day. Picture the water and sun against your skin.'],
        ['Sand', 'Imagine picking up sand, feeling its texture, and letting it slip away.'],
        ['Return', 'Open your eyes. Notice how vivid an imagined experience can feel.']
      ]),
      reflection('ordinary-as-new', 'Look at the ordinary as if it were new', [
        ['Pause', 'Stop scrolling. Look at your thumb, move it, and notice how it interacts with the phone.'],
        ['Look up', 'Slowly scan the room. Pick one familiar object.'],
        ['See it anew', 'Look at its shape, texture, or purpose as though you’d never encountered it before.']
      ]),
      reflection('bedtime-reset', 'Bedtime reset', [
        ['Pause', 'Put the phone down for a moment and take an easy breath.'],
        ['Wash up', 'Splash water on your face and brush your teeth. Take your usual time.'],
        ['Get into bed', 'Take another easy breath, then get into bed.']
      ])
    ]
  },
  {
    name: 'Thoughts, feelings & decisions',
    patterns: [
      reflection('notice-the-thought', 'Question the “I’m behind” thought', [
        ['Name it', 'Pick a judgment you’ve noticed: “I’m behind,” “I’m not enough,” or “Something is wrong with me.”'],
        ['Rephrase', 'Try “I had a thought that…” Then try “I’m noticing a thought that…”'],
        ['Question it', 'What’s the evidence? If the thought is about being behind, ask: behind whom, on what schedule, and who made it?'],
        ['Compare', 'If you’re comparing yourself to someone, is it someone from school, a stranger online, or an imagined version of yourself?'],
        ['Let it be', 'You don’t have to prove the opposite. Let the thought remain without treating it as a fact.']
      ]),
      reflection('find-a-counterexample', 'Find one counterexample to “Nobody likes me”', [
        ['Notice it', 'Try “I’m noticing the thought that nobody likes me.”'],
        ['One example', 'Think of one person or moment that doesn’t fit that judgment.'],
        ['Leave it open', 'One counterexample is enough to question the word “nobody.” You don’t have to make the feeling disappear.']
      ]),
      reflection('failure-not-identity', 'Separate failing from being a failure', [
        ['Notice it', 'Try “I’m noticing the thought that I’m a failure.”'],
        ['Name the event', 'What specifically went wrong? Describe what happened without labeling yourself.'],
        ['Question the label', 'Does failing at something make it your identity? Let that question sit without forcing an answer.']
      ]),
      reflection('sky-and-clouds', 'Sky & clouds', [
        ['Notice', 'Notice a thought or feeling as it passes. If a meeting comes to mind, notice the memory without replaying it on purpose.'],
        ['Let it pass', 'Picture it as a cloud. You don’t have to decide whether it’s true or make it go away.'],
        ['Find the sky', 'Remember you’re the one noticing. This moment, job, or outcome isn’t your whole identity.']
      ]),
      reflection('two-arrows', 'Separate the two arrows', [
        ['First arrow', 'Name what happened and how it hurt. For example, a message went unanswered and it stung.'],
        ['Second arrow', 'Name the conclusion you added, such as “Nobody loves me.”'],
        ['Separate them', 'Let the hurt be real without treating that conclusion as part of the evidence.']
      ]),
      reflection('feel-then-act', 'Feel first, then choose how to act', [
        ['Name it', 'Name the sadness, anger, or jealousy before you analyze it or try to shut it off.'],
        ['Feel it', 'Give the feeling space without assuming it tells you what to do.'],
        ['Choose', 'Pick a response that fits your values. Feeling angry needn’t mean yelling; jealousy needn’t mean controlling anyone.']
      ]),
      reflection('let-two-truths-stand', 'Let two truths stand', [
        ['Find both sides', 'Name two feelings or truths that seem to pull in different directions.'],
        ['Use “and”', 'Put them in one sentence: “I grieve what I lost, and I’m grateful for what’s left.” Or try “I can be generous and keep firm boundaries.”'],
        ['Let both be', 'Notice what it’s like to hold both sides without making one cancel the other.']
      ]),
      reflection('check-the-replay', 'Ask what the replay is doing', [
        ['Pick an event', 'Think of a past event you keep replaying. Has any replay changed what happened?'],
        ['Get curious', 'What might the replay be doing instead? Is there a feeling or surprise it’s trying to protect you from?'],
        ['Widen or narrow', 'If you’re circling, notice your body and surroundings. Narrow your attention again if there’s a problem you can solve.']
      ]),
      reflection('worry-memory-test', 'Put a worry in perspective', [
        ['Recall', 'Recall what you ate two days ago, what you watched three clips ago, and what worried you this time last month.'],
        ['Look ahead', 'How much of today’s worry are you likely to remember next week?'],
        ['Notice change', 'Try “This too shall pass.” Let it put a difficult moment in perspective or help you savor a good one.']
      ]),
      reflection('name-the-fear', 'Name the fear, then answer it', [
        ['Name it', 'What are you actually afraid of: rejection, failure, judgment, or making a mistake?'],
        ['Answer it', 'Respond to that fear specifically. Rejection happens to others too; a mistake can show you what to learn; people may judge either choice.'],
        ['Keep perspective', 'The risk doesn’t have to disappear. What could you do if it happens?']
      ]),
      reflection('remove-the-scoreboard', 'Remove the scoreboard', [
        ['With the number', 'Say an achievement with your age or rank attached.'],
        ['Without it', 'Say the same achievement again without the number. Notice whether it feels smaller.'],
        ['Check the pride', 'Are you proud of what you did, of getting there first, or of both?']
      ]),
      reflection('check-an-old-goal', 'Check an old goal', [
        ['Look back', 'Name something your past self wanted that you now have.'],
        ['Notice the shift', 'Did you immediately move the goalpost? Let yourself acknowledge what’s changed.']
      ]),
      reflection('coin-flip-preference', 'Use a coin to notice a preference', [
        ['Two options', 'Think of two options. Assign each one a side of a coin.'],
        ['Notice the wish', 'Imagine flipping the coin, or flip a real one. Which result were you hoping for?'],
        ['Choose for yourself', 'Don’t give the decision to the coin. Ask if you can live with the consequences of the option you wanted.']
      ]),
      reflection('check-the-urge', 'Check the urge before following it', [
        ['Notice the urge', 'Name the impulse without acting on it yet.'],
        ['Look underneath', 'Is there boredom, loneliness, stress, overstimulation, or a wish to escape?'],
        ['Choose', 'Would acting on the urge serve you? You can also choose a useful action even when you don’t feel like doing it.']
      ]),
      reflection('different-belief', 'Act on a different belief', [
        ['Imagine', 'If you genuinely believed you could succeed, what would you do or interpret differently?'],
        ['Try it', 'Pick one small action or one interpretation you can try today.']
      ]),
      reflection('replace-a-put-down', 'Replace a repeated put-down', [
        ['Catch the line', 'Notice a put-down you often repeat to yourself.'],
        ['Try a new line', 'Replace it with something kinder that you can believe. Try using it again the next time the put-down comes up.']
      ]),
      reflection('three-day-affirmation', 'Revisit an affirmation for three days', [
        ['Pick a line', 'Try “I deserve good things,” or choose a line that sounds like you.'],
        ['Say it again', 'Repeat it once today, then revisit it on the next two days. Notice how it feels without expecting it to change the outcome.']
      ])
    ]
  },
  {
    name: 'Setbacks & everyday action',
    patterns: [
      reflection('next-opportunity', 'Reset at the next opportunity', [
        ['Name the miss', 'Pick one thing you missed or wish you’d handled differently. State what happened without judging the whole day.'],
        ['Next chance', 'If you missed a gym session, plan the next one. If you regret what you said in a meeting, decide what you’ll say differently next time.']
      ]),
      reflection('small-action-for-your-mood', 'Choose one small action for your mood', [
        ['Notice', 'Do things feel out of your control, are you close to giving up, or do you feel overloaded?'],
        ['Match the action', 'If things feel out of control, organize one small thing. If you feel like giving up, recall a specific success. If you feel overloaded, do one simple task you enjoy.'],
        ['Try one', 'Try just the action that fits. It doesn’t have to fix the whole day.']
      ]),
      reflection('delay-the-verdict', 'Delay the verdict on a setback', [
        ['Pause the verdict', 'Before deciding it was a disaster, try “Maybe, maybe not.”'],
        ['Find your options', 'When you’re ready, ask what you learned, what you control now, and what gives you a reason to move forward.'],
        ['Move forward', 'Choose one next step. You don’t have to believe the setback happened for a reason.']
      ]),
      reflection('write-the-problem', 'Write down the problem', [
        ['Put it on paper', 'Write the problem you’re facing in your own words. There’s no required format.'],
        ['Decide later', 'Check which decisions actually need to be made now and which can wait.']
      ]),
      reflection('allow-either-outcome', 'Act while allowing either outcome', [
        ['Take action', 'Pick an action you can take, such as applying for a job or asking an interview question you genuinely want answered.'],
        ['Allow either answer', 'Let either outcome be possible. It doesn’t have to stop you taking the next useful step.'],
        ['Learn and retry', 'If you’re turned down, see what information you can use and decide whether to try again.']
      ]),
      reflection('as-if-cue', 'Use an “as if” cue for an ordinary task', [
        ['Pick a task', 'Choose one familiar activity, like brushing your teeth, reading, or visiting family.'],
        ['Give it a cue', 'Brush as if the dentist were watching, read as if the next chapter held the answer, or visit your parents as if it were your last Sunday together.'],
        ['Try it', 'Do the activity and notice what the cue changes.']
      ]),
      reflection('named-persona', 'Name a version of yourself for pressure', [
        ['Give it a name', 'Picture a version of yourself you’d like to draw on under pressure. Give that version a name.'],
        ['Make it concrete', 'How would they speak, think, and carry themselves?'],
        ['Use it under pressure', 'When pressure hits, ask how that version of you would handle the next moment. Try one small action.']
      ])
    ]
  },
  {
    name: 'Conversations & relationships',
    patterns: [
      reflection('four-conversations', 'Four progressively harder conversations', [
        ['Ask for feedback', 'Ask someone you spend time with what they see as your biggest flaw. Listen without defending yourself.'],
        ['Make room', 'Ask someone you love if they’ve ever held back because they feared your reaction. If they say yes, hear them out.'],
        ['Notice avoidance', 'Ask at least two people close to you what they’ve noticed you avoiding. Ask what they observed, not what they’d do.'],
        ['Share something', 'When you feel ready, tell someone you trust about a fear, insecurity, choice, or regret you haven’t felt able to say.']
      ]),
      reflection('listen-first', 'Listen before defending or fixing', [
        ['Ask', 'If someone is upset with you, ask how it looks from where they’re standing. If they’re venting, ask what it’s been like for them.'],
        ['Hear them out', 'Listen without rehearsing a defense or jumping to a solution. Let them finish before you respond.']
      ]),
      reflection('adult-child-conversation', 'Ask a different question of your adult child', [
        ['Ask with curiosity', 'Swap a check-up question for “What are you excited about?” or “What do you think about this?”'],
        ['Listen', 'Let them talk about something they know without turning it into a test of their choices.'],
        ['Other side', 'If you’re the adult child, notice when the conversation brings up the urge to prove you’re not a kid.']
      ]),
      reflection('say-a-boundary', 'Say a boundary', [
        ['Name the treatment', 'Describe the behavior you’re responding to in plain terms.'],
        ['Say what you need', 'Be direct about what you need.'],
        ['Name your action', 'Explain what you will do, and choose a time and way to say it that feels safe.']
      ]),
      reflection('watch-behavior', 'Look for behavior over time', [
        ['Follow-through', 'Notice whether someone does what they said they would and how they respond when they’re wrong.'],
        ['Treatment of others', 'Notice how they speak about people who aren’t there and how they treat people who can’t do anything for them.'],
        ['Look for patterns', 'Consider what they laugh at, boast about, or complain about over time. One interaction isn’t a diagnosis.']
      ]),
      reflection('what-is-still-yours', 'Check what’s still yours in a relationship', [
        ['Look back', 'When did you last do something that was just yours: a hobby, a project, or time with a friend?'],
        ['Make room', 'Pick a way to make time for that part of your life again.']
      ]),
      reflection('make-direct-contact', 'Make one direct contact', [
        ['Reach out', 'Think of someone you’d miss and send them a simple message today, if you want to reconnect.'],
        ['Reply on your terms', 'When you see a message and have time, reply without matching their delay just to look less interested.']
      ]),
      reflection('through-someone-elses-eyes', 'See yourself through someone who knows you', [
        ['Think of someone', 'Choose someone who knows the small details about you.'],
        ['Imagine forgetting', 'If you’d forgotten who you were, what would you want them to remind you of?'],
        ['Their answer', 'What do you think they’d actually say? Notice how it compares with what you hoped to hear.']
      ]),
      reflection('ask-what-they-remember', 'Ask what someone will never forget', [
        ['Choose someone', 'Think of someone you’ve known for at least three years.'],
        ['Ask and listen', 'Ask “What’s something I’ve done that you’ll never forget?” Give them time to answer.']
      ]),
      reflection('help-without-debt', 'Make clear that help isn’t a debt', [
        ['Say why', 'After helping someone, tell them why you chose to: “I knew it mattered to you.”'],
        ['Make it optional', 'Say they don’t owe you anything. If they can help you someday, that’s welcome; if they can’t, that’s okay too.']
      ]),
      reflection('thanks-for-waiting', 'Thank the person who waited', [
        ['Acknowledge the time', 'When you’re late, recognize that the other person gave up some of their time.'],
        ['Say it directly', 'Say “Thanks for waiting.”']
      ]),
      reflection('ask-about-interest', 'Ask how someone shows interest', [
        ['Start generally', 'For the “firefighter” prompt, ask whether they usually show their interest in someone or keep it to themselves.'],
        ['Listen to the example', 'Notice how they describe it and whether they bring you into the example. Take it as a conversation, not proof of attraction.']
      ])
    ]
  },
  {
    name: 'Bonus · expression practice',
    patterns: [
      reflection('gift-reaction', 'Practice reacting to a gift', [
        ['Expression', 'Raise your eyebrows and smile broadly.'],
        ['Say it', 'Try saying “No way! How did you know?” Hold the expression briefly, then relax.']
      ])
    ]
  }
];
