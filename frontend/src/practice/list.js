// The practice problems, without their code (that is in problems.js, loaded only on a problem page).
// n is the step number saved in a learner's progress: never change or reuse one, give a new problem the next free n.
export const TOPICS = ['Combinational', 'Arithmetic', 'Sequential', 'State machines', 'Memory and flow control', 'Clock crossing', 'Find the bug', 'Read the waveform']
export const LEVELS = ['Easy', 'Medium', 'Hard']
export const XP = { Easy: 10, Medium: 20, Hard: 30 }

const [C, A, S, F, M, X, B, W] = TOPICS
const [E, D, H] = LEVELS
const p = (n, id, topic, level, title) => ({ n, id, topic, level, title })

export const PROBLEMS = [
  p(0, 'gates', C, E, 'Three gates'),
  p(1, 'mux4', C, E, '4-to-1 multiplexer'),
  p(2, 'decoder', C, E, '3-to-8 decoder with enable'),
  p(3, 'byte-swap', C, E, 'Byte swap'),
  p(4, 'priority-encoder', C, E, 'Priority encoder'),
  p(5, 'popcount', C, E, 'Count the ones'),
  p(6, 'gray', C, D, 'Binary to Gray and back'),
  p(7, 'one-hot', C, D, 'One-hot checker'),
  p(8, 'leading-zeros', C, D, 'Leading zero counter'),
  p(9, 'add-overflow', A, E, 'Signed adder with overflow'),
  p(10, 'compare', A, E, 'Signed and unsigned compare'),
  p(11, 'rotate', A, D, 'Rotate left'),
  p(12, 'saturate', A, D, 'Saturating adder'),
  p(13, 'multiplier', A, H, 'Shift-and-add multiplier'),
  p(14, 'divider', A, H, 'Restoring divider'),
  p(15, 'dff-async', S, E, 'Flip-flop with enable and async reset'),
  p(16, 'edges', S, E, 'Edge detector'),
  p(17, 'tick', S, E, 'Tick every N clocks'),
  p(18, 'updown', S, E, 'Up/down counter that stops at the ends'),
  p(19, 'sipo', S, E, 'Serial in, parallel out'),
  p(20, 'lfsr', S, D, '8-bit LFSR'),
  p(21, 'pwm', S, D, 'PWM generator'),
  p(22, 'debounce', S, D, 'Button debouncer'),
  p(23, 'seq-0110', F, D, 'Detect 0110, no overlap'),
  p(24, 'vending', F, D, 'Vending machine'),
  p(25, 'stretch', F, D, 'Pulse stretcher'),
  p(26, 'serial-rx', F, H, 'Serial byte receiver'),
  p(27, 'ram', M, E, 'Synchronous RAM'),
  p(28, 'regfile', M, D, 'Register file with bypass'),
  p(29, 'stack', M, D, 'Hardware stack'),
  p(30, 'pipe-reg', M, D, 'Valid/ready pipeline register'),
  p(31, 'skid', M, H, 'Skid buffer'),
  p(32, 'sync2', X, E, 'Two-flop synchroniser'),
  p(33, 'reset-sync', X, D, 'Reset synchroniser'),
  p(34, 'pulse-cross', X, H, 'Send a pulse to another clock'),
  p(35, 'bug-latch', B, E, 'The output that remembers'),
  p(36, 'bug-shift', B, E, 'A three-stage delay that takes one clock'),
  p(37, 'bug-average', B, E, 'The average that is too small'),
  p(38, 'bug-signed', B, D, 'Minus one is not bigger than one'),
  p(39, 'bug-fifo', B, D, 'The FIFO that loses data'),
  p(40, 'bug-fsm', B, D, 'The handshake that never ends'),
  p(41, 'wave-gate', W, E, 'Three inputs, one output'),
  p(42, 'wave-toggle', W, E, 'What does t do?'),
  p(43, 'wave-count', W, D, 'A counter with a twist'),
  p(44, 'wave-pulse', W, D, 'When does the pulse appear?'),
]
export const problem = id => PROBLEMS.find(x => x.id === id)
export const solvedXp = solved => PROBLEMS.reduce((a, x) => a + (solved.includes(x.n) ? XP[x.level] : 0), 0)
