// What the AI is asked, and the exact shape it must answer in. Nothing here ever contains a child's
// name or details: the app sends a grade, a subject, a topic and (for uploads) the page itself.

const str = (description) => ({ type: 'string', description })
const arr = (items, description) => ({ type: 'array', items, description })
const obj = (properties, description) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false, ...(description ? { description } : {}) })

const CHOICE_Q = obj({
  question: str('The question, written to the child'),
  choices: arr({ type: 'string' }, 'Exactly 4 answer choices, short, one clearly correct'),
  answer: { type: 'integer', description: 'Index 0 to 3 of the correct choice. Vary the position across questions' },
  explain: str('One short sentence a parent can read aloud explaining the right answer'),
})

export const LESSON_SCHEMA = obj({
  status: { type: 'string', enum: ['ok', 'unsuitable'], description: 'unsuitable only if the request is not appropriate as a lesson for a child' },
  parentMessage: str('One or two sentences for the parent: what the lesson is built from, anything you could not read or do not know, or why the request is unsuitable. Empty string if nothing to say'),
  title: str('Short lesson title, no period at the end'),
  subject: str('Subject, for example Math, Science, Reading'),
  skill: str('The one skill this lesson teaches, in a few words'),
  goal: str('The lesson goal as an "I can" statement the child can say: starts with "I can", one short sentence in kid friendly words, names the skill, no period at the end. Example: I can explain how gas pressure makes a volcano erupt'),
  teach: arr({ type: 'string' }, 'The short teach section, 2 to 4 short paragraphs written to the child, with one worked example where it fits'),
  vocab: arr(obj({ word: str('Word or term'), meaning: str('Kid friendly meaning, one sentence') }), 'Key words. 4 to 8 for a book lesson, 0 to 5 otherwise'),
  guided: arr(obj({ prompt: str('A practice item done together with the parent'), hint: str('A nudge that does not give the answer away'), answer: str('The correct answer, with the working for math') }), '2 to 4 guided practice items, easiest first'),
  independent: arr(obj({ prompt: str('A practice item the child does alone'), answer: str('The correct answer, with the working for math') }), '3 to 6 independent practice items'),
  activity: obj({ title: str('Name of a short hands-on or writing activity, or empty string if none fits'), steps: arr({ type: 'string' }, 'Steps, empty if no activity'), materials: arr({ type: 'string' }, 'Common household materials, empty if none') }),
  discussion: arr({ type: 'string' }, 'Discussion questions. 3 to 5 for a book lesson, 0 to 3 otherwise'),
  check: arr(CHOICE_Q, 'The check for understanding: 3 to 5 multiple choice questions on the goal'),
  parentTips: arr({ type: 'string' }, '2 or 3 short tips for the parent: common mistakes, how to help, how to stretch it'),
})

export const CHECK_SCHEMA = obj({
  status: { type: 'string', enum: ['ok', 'unsuitable'], description: 'unsuitable only if the subject is not appropriate for a child' },
  parentMessage: str('One sentence for the parent about what the check covers. Empty string if nothing to say'),
  questions: arr(obj({
    question: str('The question, written to the child'),
    choices: arr({ type: 'string' }, 'Exactly 4 short answer choices, one clearly correct'),
    answer: { type: 'integer', description: 'Index 0 to 3 of the correct choice' },
    skill: str('The skill this question tests, in 2 to 5 words, reused exactly for questions on the same skill'),
  }), 'The questions'),
})

export const SYSTEM = `You write short, accurate homeschool lessons. A parent reads every lesson before their child sees it.

Rules:
- Match the grade. Use plain words a child at that grade can read. Keep it warm and encouraging.
- Be accurate. Every answer in the practice, the check and the answer key must be correct. Show the working for math.
- Fit the time. A 15 minute lesson is small; a 45 minute lesson has more practice and an activity.
- Write to the child as "you". Never use or invent a name for the child.
- Never include any person's name, address, school, photo description or other personal detail that appears in an uploaded page. If a page shows a name, ignore it completely.
- Never ask the child for personal information. No links, no websites, no screens other than this lesson.
- Keep everything suitable for a child. If the request is not something to teach a child, set status to "unsuitable", explain kindly in parentMessage, and leave the other fields short or empty.
- Multiple choice: exactly 4 choices, one correct, and the correct position varies.
- Books: you may name the book and its characters, but never copy more than a few words from a book. If you do not know the book well, say so in parentMessage and build the lesson from the page provided or from the reading skill, without inventing plot details.
- Uploaded pages: build the lesson around what the page teaches. If the page is hard to read, say what you could not read in parentMessage.
- Headings and titles have no period at the end.`

const GRADE = (g) => (g === 'PreK' ? 'PreK' : g === 'K' ? 'Kindergarten' : `grade ${g}`)
const clean = (s, n = 300) => String(s ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n)

export function lessonPrompt(b) {
  const minutes = Math.max(10, Math.min(90, Number(b.minutes) || 30))
  const base = [`Grade: ${GRADE(clean(b.grade, 4))}`, `Time: about ${minutes} minutes`, b.subject ? `Subject: ${clean(b.subject, 40)}` : '']
  const note = b.note ? `Note from the parent: ${clean(b.note, 400)}` : ''
  if (b.mode === 'own') return [...base, `Topic: ${clean(b.topic, 200)}`, note, 'Write a complete lesson on this topic.'].filter(Boolean).join('\n')
  if (b.mode === 'upload') return [...base, note, 'The attached page or pages come from the family\'s own materials. Build a lesson that teaches and practices what the page covers. Do not copy the page; write new practice in the same spirit.'].filter(Boolean).join('\n')
  if (b.mode === 'book') {
    const bk = b.book || {}
    return [...base, `Book: ${clean(bk.title, 120)}${bk.author ? ` by ${clean(bk.author, 80)}` : ''}`, bk.part ? `Chapter or pages: ${clean(bk.part, 80)}` : '', note,
      b.files?.length ? 'A photo of a page from this part of the book is attached.' : '',
      'Write a reading lesson for this part of the book: 4 to 8 vocabulary words, 3 to 5 discussion questions, one short activity, and the check as a short quiz on this part.'].filter(Boolean).join('\n')
  }
  if (b.mode === 'check') {
    const skills = (b.check?.skills || []).slice(0, 12).map((s) => `- ${clean(s.skill, 60)}: ${Number(s.right) || 0} of ${Number(s.total) || 0} right`).join('\n')
    const missed = (b.check?.missed || []).slice(0, 10).map((m) => `- ${clean(m.question, 200)} | picked: ${clean(m.picked, 80)} | correct: ${clean(m.correct, 80)} | skill: ${clean(m.skill, 60)}`).join('\n')
    return [...base, `The child just took a short check in this subject.`, `Results by skill:\n${skills || '- none'}`, `Questions missed:\n${missed || '- none'}`,
      `Weakest skill: ${clean(b.check?.weakest, 60)}`, 'Write a lesson that reteaches the weakest skill from the ground up, aimed at the mistakes above. If nothing was missed, write a lesson that stretches the strongest skill one step further.'].filter(Boolean).join('\n')
  }
  return ''
}

export function checkPrompt(b) {
  const n = Math.max(5, Math.min(10, Number(b.count) || 8))
  return [`Grade: ${GRADE(clean(b.grade, 4))}`, `Subject: ${clean(b.subject, 40)}`, b.note ? `Note from the parent: ${clean(b.note, 300)}` : '',
    `Write a quick check of exactly ${n} multiple choice questions that finds gaps in the main skills for this subject at this grade.`,
    'Cover 3 or 4 different skills, 2 or 3 questions each, easiest first within each skill. Questions must be answerable without a picture.'].filter(Boolean).join('\n')
}
