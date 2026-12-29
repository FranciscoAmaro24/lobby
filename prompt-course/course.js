/* The course: what it teaches, and buying it with Dead Cert's carrots. No DOM, so node tests it. */
(root => {
  'use strict';
  const PRICE = 500, KEY = 'prompt-course.v1';
  const LESSONS = [
    { id: 'talk', title: 'Talk, do not type', text: 'Most prompts are too short because typing is work. Use dictation and say everything: what is wrong, who it is for, what you tried, what you changed your mind about. Rambling is fine; missing context is not. Type only file names and exact numbers, which dictation gets wrong.',
      weak: 'fix the button', loud: 'The save button on the notes page. It is tiny, it is on the left, and on a phone my thumb covers it. My gran could not find it. Make it bigger, put it where a thumb reaches, and leave the other buttons alone.' },
    { id: 'ask', title: 'Ask for ten times more', text: 'Ask for a little and you get small changes. Ask for ten times, and it has to look for a different way. Landing on six is still a win. This only works on something you can measure: “ten times faster” is a goal, “no bugs, ever” is a wish.',
      weak: 'make the page a bit faster', loud: 'This page takes 4 seconds to open. I want 0.4. Measure it first, tell me what takes the time, then change the largest thing and measure again. Show me both numbers.' },
    { id: 'swarm', title: 'Swarm it', text: 'Several agents at once are faster only when their jobs do not touch. Give each its own files and its own finish line. Two agents in one file undo each other, and every agent uses up your plan.',
      weak: 'use lots of agents to make my game', loud: 'Split this between three agents. One does the sounds, in the sounds folder. One does the menu, in menu.js. One writes tests and changes nothing else. When all are done, put it together and run the tests.' },
    { id: 'show', title: 'Show it', text: 'Some things take a page to describe and four seconds to film. Use a screenshot, a sketch, or a short clip if your tool takes video. Keep it to one thing, and say where to look.',
      weak: 'the jump feels weird', loud: 'Here is a clip. Look at 0:04: at the top of the jump it hangs, then drops like a brick. I want it to come down the way it went up.' },
    { id: 'check', title: 'Check the work', text: '“Done” is a word, not proof. Ask for something you can look at: the test results, a picture of the screen, the number before and after. Then open it yourself. This is the lesson people skip on stream.',
      weak: 'is it finished?', loud: 'Run all the tests and show me the result. Then open the page at the size of a phone and show me a picture. If anything was left out, say what.' },
    { id: 'rage', title: 'Rage, but usefully', text: 'Capital letters do not make a model smarter. What helps in a rant is that people finally say what is wrong. So rant, then make sure it holds three things: what happened, what should have happened, and what must stay as it is.',
      weak: 'NO. WRONG. AGAIN.', loud: 'NO. The car drives BACKWARDS when I press up. Up is forwards. The steering is good, do NOT touch the steering. Fix only the direction, and tell me why it was backwards.' },
  ];
  /** Reads a saved copy. Anything odd in it is dropped. */
  function load(text) {
    let d = null; try { d = JSON.parse(text); } catch { /* nothing kept */ }
    return { owned: d?.owned === true, done: Array.isArray(d?.done) ? LESSONS.map(l => l.id).filter(id => d.done.includes(id)) : [] };
  }
  /** Pays for the course from a Dead Cert save. Changes both, or neither. */
  function buy(course, purse, now) {
    if (course.owned || purse.carrots < PRICE) return false;
    purse.carrots -= PRICE; purse.updated = now; course.owned = true;
    return true;
  }
  const api = { PRICE, KEY, LESSONS, load, buy };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Course = api;
})(typeof window !== 'undefined' ? window : globalThis);
