// Stand-in for the Claude Messages API, for local tests only. Returns a fixed lesson or check in
// the requested schema and keeps the last requests so a test can inspect what was sent.
import http from 'node:http'
const seen = []
const lesson = (topic) => ({
  status: 'ok', parentMessage: 'Built from the topic you typed.', title: `All about ${topic}`, subject: 'Science', skill: 'How volcanoes erupt',
  goal: 'You will explain how magma, pressure and vents make a volcano erupt.',  // left as "You will" on purpose: the server turns it into an I can statement
  teach: ['Deep under the ground it is hot enough to melt rock. Melted rock underground is called magma.', 'Magma is lighter than the rock around it, so it rises. Gas trapped in the magma builds pressure, like a shaken soda bottle.', 'When the pressure is strong enough, magma pushes out through an opening called a vent. Once it is outside we call it lava.'],
  vocab: [{ word: 'magma', meaning: 'Melted rock under the ground' }, { word: 'lava', meaning: 'Melted rock that has come out of a volcano' }, { word: 'vent', meaning: 'The opening where lava and gas come out' }],
  guided: [{ prompt: 'What do we call melted rock that is still underground?', hint: 'It starts with m', answer: 'Magma' }, { prompt: 'Why does magma rise?', hint: 'Think about what floats', answer: 'It is lighter than the solid rock around it' }],
  independent: [{ prompt: 'Draw a volcano and label the magma, vent and lava.', answer: 'Magma below, vent at the top opening, lava flowing out' }, { prompt: 'What builds the pressure inside a volcano?', answer: 'Gas trapped in the magma' }, { prompt: 'Is lava hotter or cooler than the air around it?', answer: 'Much hotter' }],
  activity: { title: 'Baking soda volcano', steps: ['Put 2 spoons of baking soda in a cup', 'Add a squirt of dish soap', 'Pour in vinegar and watch'], materials: ['baking soda', 'vinegar', 'dish soap', 'a cup'] },
  discussion: [], 
  check: [
    { question: 'What is magma?', choices: ['Melted rock underground', 'Cold rock', 'A kind of cloud', 'Ocean water'], answer: 0, explain: 'Magma is melted rock under the ground.' },
    { question: 'What do we call magma once it comes out?', choices: ['Ash', 'Lava', 'Steam', 'Sand'], answer: 1, explain: 'Outside the volcano it is called lava.' },
    { question: 'What builds pressure in a volcano?', choices: ['Wind', 'Rain', 'Trapped gas', 'Snow'], answer: 2, explain: 'Gas trapped in magma builds pressure.' },
    { question: 'Where does lava come out?', choices: ['The roots', 'The vent', 'The river', 'The sky'], answer: 1, explain: 'Lava comes out through the vent.' },
  ],
  parentTips: ['Kids often mix up magma and lava. Ask where the rock is to decide.', 'Stretch it by finding a real volcano on a map.'],
})
const check = { status: 'ok', parentMessage: 'Covers place value, addition and fractions.', questions: [
  { question: 'What is 400 + 30 + 5?', choices: ['435', '453', '345', '4305'], answer: 0, skill: 'Place value' },
  { question: 'Which digit is in the tens place in 682?', choices: ['6', '8', '2', '68'], answer: 1, skill: 'Place value' },
  { question: 'What is 27 + 48?', choices: ['65', '75', '76', '85'], answer: 1, skill: 'Adding two digit numbers' },
  { question: 'What is 56 + 39?', choices: ['85', '94', '95', '96'], answer: 2, skill: 'Adding two digit numbers' },
  { question: 'Which fraction is the same as one half?', choices: ['1/3', '2/4', '3/4', '1/4'], answer: 1, skill: 'Fractions' },
  { question: 'Which is bigger, 1/2 or 1/4?', choices: ['1/4', 'They are the same', '1/2', 'You cannot tell'], answer: 2, skill: 'Fractions' },
] }
http.createServer((req, res) => {
  let b = ''
  req.on('data', (c) => { b += c })
  req.on('end', () => {
    if (req.url === '/_seen') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(seen.slice(-20))) }
    if (req.url === '/_reset') { seen.length = 0; res.writeHead(200); return res.end('ok') }
    let body = {}
    try { body = JSON.parse(b) } catch {}
    seen.push({ headers: { key: req.headers['x-api-key'] ? 'present' : 'missing', version: req.headers['anthropic-version'] }, body })
    const isCheck = !!body?.output_config?.format?.schema?.properties?.questions
    const text = body.messages?.[0]?.content?.find?.((x) => x.type === 'text')?.text || ''
    const topic = (/Topic: (.*)/.exec(text) || [])[1] || (/Book: (.*)/.exec(text) || [])[1] || 'this page'
    const data = isCheck ? check : lesson(topic)
    const inTok = Math.round(JSON.stringify(body).length / 3.2)
    const outTok = Math.round(JSON.stringify(data).length / 3.2)
    setTimeout(() => {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ id: 'msg_test', type: 'message', role: 'assistant', model: body.model, stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(data) }], usage: { input_tokens: inTok, output_tokens: outTok } }))
    }, 400)
  })
}).listen(8794, '127.0.0.1', () => console.log('mock claude on 8794'))
