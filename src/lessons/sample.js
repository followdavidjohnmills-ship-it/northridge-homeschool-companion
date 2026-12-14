// Shown only while the lesson maker is not switched on, so the flow can be tried end to end.
// Every sample is labelled as a sample in the app.

export const SAMPLE_LESSON = {
  status: 'ok',
  parentMessage: 'This is a sample lesson. When the lesson maker is switched on, lessons are written for the topic, page or book you give it.',
  title: 'How a Volcano Erupts',
  subject: 'Science',
  skill: 'Explaining how volcanoes erupt',
  goal: 'You will explain how magma, gas pressure and a vent work together to make a volcano erupt.',
  teach: [
    'Deep inside the Earth it is so hot that some rock melts. Melted rock that is still underground is called magma.',
    'Magma is lighter than the solid rock around it, so it slowly rises, a little like a bubble rising in honey. Magma also holds gas. As it rises, the gas pushes harder and harder, the way gas pushes on the cap of a shaken bottle of soda.',
    'When the push is strong enough, the magma bursts out through an opening in the ground called a vent. Once melted rock is outside, we call it lava. Lava cools and hardens into new rock, and over many eruptions those layers build the volcano into a mountain.',
  ],
  vocab: [
    { word: 'magma', meaning: 'Melted rock that is still under the ground' },
    { word: 'lava', meaning: 'Melted rock that has come out onto the surface' },
    { word: 'vent', meaning: 'The opening where magma, gas and ash come out' },
    { word: 'erupt', meaning: 'To burst out suddenly' },
  ],
  guided: [
    { prompt: 'Point to where the magma is in a volcano picture. Is it above or below the ground?', hint: 'Remember what we call melted rock before it comes out', answer: 'Below the ground. Magma is underground melted rock' },
    { prompt: 'Why does magma rise toward the surface?', hint: 'Think about a bubble in honey', answer: 'It is lighter than the solid rock around it, so it moves up' },
    { prompt: 'A bottle of soda is shaken and then opened. How is that like a volcano?', hint: 'What was trapped inside the bottle?', answer: 'Trapped gas pushes out suddenly, just like gas in magma pushes it out of the vent' },
  ],
  independent: [
    { prompt: 'Draw a volcano. Label the magma, the vent and the lava.', answer: 'Magma underground, vent at the opening, lava flowing down the outside' },
    { prompt: 'In your own words, what is the difference between magma and lava?', answer: 'Both are melted rock. Magma is underground and lava is on the surface' },
    { prompt: 'What makes the push that starts an eruption?', answer: 'Gas trapped in the magma building up pressure' },
    { prompt: 'How can eruptions make a volcano taller over time?', answer: 'Lava cools into new rock, and layers build up after each eruption' },
  ],
  activity: {
    title: 'Kitchen volcano',
    steps: ['Stand a small cup on a tray', 'Add 2 spoonfuls of baking soda and a drop of dish soap', 'Pour in a little vinegar and watch the eruption', 'Talk about it: what was the gas, and where was the vent'],
    materials: ['small cup', 'tray', 'baking soda', 'vinegar', 'dish soap'],
  },
  discussion: [],
  check: [
    { question: 'What is magma?', choices: ['Melted rock under the ground', 'A kind of cloud', 'Cold, hard rock', 'Water in a lake'], answer: 0, explain: 'Magma is melted rock that is still under the ground.' },
    { question: 'What do we call melted rock once it is outside the volcano?', choices: ['Ash', 'Steam', 'Lava', 'Sand'], answer: 2, explain: 'Outside the volcano, melted rock is called lava.' },
    { question: 'What builds up the push that makes a volcano erupt?', choices: ['Wind', 'Trapped gas', 'Rain', 'Snow'], answer: 1, explain: 'Gas trapped in the magma pushes harder and harder.' },
    { question: 'Where do magma and gas come out?', choices: ['The roots', 'The crust of bread', 'The river', 'The vent'], answer: 3, explain: 'The opening is called the vent.' },
  ],
  parentTips: [
    'Kids often mix up magma and lava. Ask "Is it underground or outside?" to decide.',
    'For a stretch, find a real volcano on a map and look up when it last erupted.',
  ],
}

export const SAMPLE_CHECK = {
  status: 'ok',
  parentMessage: 'This is a sample quick check. When the lesson maker is switched on, the check is written for the subject and grade you pick.',
  questions: [
    { question: 'What is 400 + 30 + 5?', choices: ['435', '453', '345', '4,305'], answer: 0, skill: 'Place value' },
    { question: 'In the number 682, which digit is in the tens place?', choices: ['6', '8', '2', '68'], answer: 1, skill: 'Place value' },
    { question: 'What is 27 + 48?', choices: ['65', '75', '76', '85'], answer: 1, skill: 'Adding two digit numbers' },
    { question: 'What is 56 + 39?', choices: ['85', '94', '95', '96'], answer: 2, skill: 'Adding two digit numbers' },
    { question: 'Which fraction is the same as one half?', choices: ['1/3', '2/4', '3/4', '1/4'], answer: 1, skill: 'Fractions' },
    { question: 'Which is bigger, 1/2 or 1/4?', choices: ['1/4', 'They are the same', '1/2', 'You cannot tell'], answer: 2, skill: 'Fractions' },
  ],
}

export const SAMPLE_CHECK_LESSON = {
  status: 'ok',
  parentMessage: 'This is a sample lesson built from the sample quick check.',
  title: 'Halves and Fourths',
  subject: 'Math',
  skill: 'Fractions',
  goal: 'You will show halves and fourths and tell which fraction is bigger.',
  teach: [
    'A fraction is a part of a whole that has been cut into equal pieces. The bottom number tells how many equal pieces the whole has. The top number tells how many pieces we are talking about.',
    'Cut a sandwich into 2 equal pieces and each piece is one half, written 1/2. Cut the same sandwich into 4 equal pieces and each piece is one fourth, written 1/4.',
    'Two fourths cover the same amount as one half, so 2/4 = 1/2. And because a half is cut into fewer pieces, each piece is bigger: 1/2 is bigger than 1/4.',
  ],
  vocab: [{ word: 'fraction', meaning: 'A number that names equal parts of a whole' }, { word: 'equal', meaning: 'The same size' }],
  guided: [
    { prompt: 'Fold a paper in half. How many equal parts? What is each part called?', hint: 'Count the parts after you unfold it', answer: '2 equal parts. Each part is one half, 1/2' },
    { prompt: 'Fold it in half again. How many parts now? What is each part called?', hint: 'Unfold and count again', answer: '4 equal parts. Each part is one fourth, 1/4' },
    { prompt: 'Shade 2 of the 4 parts. What fraction did you shade, and what is it the same as?', hint: 'Compare it with the half fold', answer: '2/4, which is the same as 1/2' },
  ],
  independent: [
    { prompt: 'Draw a circle and split it into 2 equal parts. Shade 1/2.', answer: 'One of two equal halves shaded' },
    { prompt: 'Draw a square and split it into 4 equal parts. Shade 1/4.', answer: 'One of four equal parts shaded' },
    { prompt: 'Which is more pizza: 1/2 of a pizza or 1/4 of the same pizza?', answer: '1/2' },
    { prompt: 'Write a fraction that is the same as 1/2 using fourths.', answer: '2/4' },
  ],
  activity: { title: 'Fraction snack', steps: ['Cut a slice of bread into halves', 'Cut each half again to make fourths', 'Show 1/2 and 2/4 side by side'], materials: ['a slice of bread', 'a butter knife'] },
  discussion: [],
  check: [
    { question: 'A pizza is cut into 4 equal slices. What is one slice?', choices: ['1/2', '1/4', '4/1', '1/3'], answer: 1, explain: 'One of 4 equal parts is one fourth, 1/4.' },
    { question: 'Which is the same as 1/2?', choices: ['1/4', '3/4', '2/4', '4/4'], answer: 2, explain: 'Two fourths cover the same amount as one half.' },
    { question: 'Which piece is bigger?', choices: ['1/2', '1/4', 'They are the same', 'You cannot tell'], answer: 0, explain: 'Halves are bigger pieces than fourths of the same whole.' },
  ],
  parentTips: ['If fourths feel hard, go back to folding paper. Seeing the folds helps.', 'Equal size matters: ask "Are the pieces the same size?" every time.'],
}
