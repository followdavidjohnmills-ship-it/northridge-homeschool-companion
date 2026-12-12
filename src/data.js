// Static content: rhythms, common curricula, subject suggestions, practice sheet content.
// Everything here is plain data so it is easy to edit without touching the app logic.

export const APP_NAME = 'Northridge Homeschool Companion'

// Optional, quiet links shown at the bottom of More. Edit or empty this list freely.
export const NORTHRIDGE_LINKS = [
  { label: 'Northridge STAR testing and practice', url: 'https://northridgelearningshop.com' },
  { label: 'Paige, the full curriculum for grades 3 to 8', url: 'https://paigelearning.app' },
]

export const RHYTHMS = [
  { id: 'structured', name: 'Structured', blurb: 'Every subject has its day, Monday to Friday', days: [1, 2, 3, 4, 5], loop: false },
  { id: 'fourday', name: '4 Day Week', blurb: 'Four full days and one open day for catch up, errands or field trips', days: [1, 2, 3, 4], loop: false },
  { id: 'loop', name: 'Loop Schedule', blurb: 'Core subjects daily and everything else rotates, so nothing gets stuck on a missed Tuesday', days: [1, 2, 3, 4, 5], loop: true },
  { id: 'cm', name: 'Charlotte Mason / Relaxed', blurb: 'Short lessons, living books and plenty of margin', days: [1, 2, 3, 4, 5], loop: true },
  { id: 'coop', name: 'Co-op Mix', blurb: 'Home days plus a co-op or class day each week', days: [1, 2, 3, 4, 5], loop: false, coop: true },
]

export const CURRICULA = [
  'The Good and the Beautiful', 'Saxon Math', 'Singapore Math', 'Math-U-See', 'Math Mammoth', 'Beast Academy',
  'Teaching Textbooks', 'RightStart Math', 'Horizons', 'Abeka', 'BJU Press', 'Sonlight', 'BookShark',
  'All About Reading', 'All About Spelling', 'Logic of English', 'Explode the Code', 'IEW', 'Brave Writer',
  'First Language Lessons', 'Writing With Ease', 'Handwriting Without Tears', 'Story of the World',
  'Apologia', 'Berean Builders', 'Mystery Science', 'Real Science Odyssey', 'Gather Round', 'Torchlight',
  'Classical Conversations', 'Memoria Press', 'AmblesideOnline', 'A Gentle Feast', 'Masterbooks',
  'My Father\'s World', 'Easy Peasy', 'Khan Academy', 'Paige', 'Library books', 'Our own plan',
]

// kind: core = every school day, alt = a few days a week, extra = one day a week or the loop
export const SUBJECT_IDEAS = [
  { name: 'Math', kind: 'core' }, { name: 'Language Arts', kind: 'core' }, { name: 'Reading', kind: 'core' },
  { name: 'Handwriting', kind: 'core' }, { name: 'Spelling', kind: 'alt' }, { name: 'Science', kind: 'alt' },
  { name: 'History', kind: 'alt' }, { name: 'Geography', kind: 'extra' }, { name: 'Art', kind: 'extra' },
  { name: 'Music', kind: 'extra' }, { name: 'Nature Study', kind: 'extra' }, { name: 'Spanish', kind: 'extra' },
  { name: 'Poetry', kind: 'extra' }, { name: 'Typing', kind: 'extra' }, { name: 'PE', kind: 'extra' },
  { name: 'Bible', kind: 'core' }, { name: 'Life Skills', kind: 'extra' },
]

export const GRADES = ['PreK', 'K', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']
export const gradeNum = (g) => (g === 'PreK' ? -1 : g === 'K' ? 0 : parseInt(g, 10) || 0)
export const gradeLabel = (g) => (g === 'PreK' ? 'PreK' : g === 'K' ? 'Kindergarten' : `Grade ${g}`)

export const US_STATES = ['AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC']

export const SUBJECT_COLORS = ['#2447c6', '#1f7a5a', '#b4571d', '#8a3fb0', '#c2334d', '#0f7c8c', '#6b7a12', '#a0522d', '#3d5a80', '#7a4fd0']

// Copywork lines. All public domain (proverbs, Aesop morals, traditional sayings, older verse).
export const COPYWORK = {
  young: [
    'The sun is warm.', 'I can read a book.', 'Birds sing in the tree.', 'We plant seeds in spring.',
    'A kind word is a gift.', 'The cat sat on the mat.', 'I like to help at home.', 'Rain makes the garden grow.',
  ],
  middle: [
    'Slow and steady wins the race.', 'A stitch in time saves nine.', 'Well begun is half done.',
    'No act of kindness, no matter how small, is ever wasted.', 'Little by little does the trick.',
    'The early bird catches the worm.', 'Honesty is the best policy.', 'Where there is a will, there is a way.',
  ],
  older: [
    'It is not what we take up, but what we give up, that makes us rich.',
    'Do what you can, with what you have, where you are.',
    'The only way to have a friend is to be one.',
    'Whatever you are, be a good one.',
    'Lost time is never found again.',
    'An investment in knowledge pays the best interest.',
  ],
}

export const WRITING_PROMPTS = {
  Story: {
    young: ['A puppy finds a tiny door in the garden. What is behind it?', 'You wake up and you can fly for one day. Where do you go first?', 'A snowman comes to dinner. What happens?'],
    middle: ['You find a map in a library book that leads somewhere in your own town. Tell the story of following it.', 'The power goes out for a whole week. Write about the best day of that week.', 'A new kid at co-op has a secret talent nobody expects. Tell what happens when it is discovered.'],
    older: ['Write a story that begins with a letter delivered fifty years late.', 'Two characters want the same thing for very different reasons. Write the scene where they find out.', 'Tell a story in which the weather changes what everyone decides to do.'],
  },
  Opinion: {
    young: ['What is the best pet? Tell why.', 'Which is better, summer or winter? Give two reasons.', 'What is the best snack? Tell why you think so.'],
    middle: ['Should kids help decide what the family has for dinner? Give three reasons for your answer.', 'What is one rule you would add at home, and why would it help?', 'Is it better to read the book or watch the movie first? Explain your choice.'],
    older: ['Should students choose some of their own subjects? Make your case and answer one objection.', 'Is it better to be very good at one thing or pretty good at many? Defend your answer with examples.', 'Which invention has done more good than harm? Argue for your pick.'],
  },
  'How To': {
    young: ['Tell how to make your favorite sandwich. Use first, next and last.', 'Tell how to brush your teeth, step by step.', 'Tell how to play your favorite game.'],
    middle: ['Explain how to take care of a pet for a weekend so a friend could do it.', 'Write directions for a game you made up so someone else could play it.', 'Explain how to plant a seed and keep it alive.'],
    older: ['Explain how to plan a family day trip on a budget.', 'Write clear instructions for a skill you know well that a beginner could follow.', 'Explain how to study for a test you really want to do well on.'],
  },
  'Nature and Science': {
    young: ['Look out the window. Write three things you see and one thing you wonder.', 'Pick an animal. Tell what it eats and where it lives.', 'What does a plant need to grow? Draw and tell.'],
    middle: ['Describe a bird, bug or tree near your home so well that someone could find it.', 'Why do the seasons change? Explain it in your own words.', 'Write about what would happen if it never rained where you live.'],
    older: ['Choose something in nature that looks simple. Explain why it is more complicated than it looks.', 'Describe an experiment you could run at home, what you expect, and how you would know if you were wrong.', 'Explain one way people have changed the land near you, for better or worse.'],
  },
  'About Me': {
    young: ['What makes you happy? Draw it and tell about it.', 'Tell about someone in your family.', 'What do you want to learn this year?'],
    middle: ['Write about a time you did something hard and how you felt after.', 'Describe your perfect Saturday from morning to night.', 'What is something you used to believe that you do not believe now?'],
    older: ['Write about a moment that changed how you see something.', 'Describe a place that matters to you so a stranger would understand why.', 'What do you want to be true about you five years from now, and what would it take?'],
  },
}
