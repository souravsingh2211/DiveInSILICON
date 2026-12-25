// Role paths, used by the roadmap and the study planner. Without courses, a path means every course.
export const PATHS = [
  { id: 'all', label: 'Complete VLSI', description: 'Full journey through every course and lesson topic, in a beginner-friendly order.' },
  { id: 'rtl', label: 'RTL Design', description: 'Build digital and RTL foundations, then practise design, synthesis, timing, and interviews.', courses: ['cmos-basics', 'digital-for-vlsi', 'verilog-zero', 'advanced-rtl', 'sv-verification', 'synthesis', 'sta', 'rtl-practice', 'vlsi-interview'] },
  { id: 'verification', label: 'Verification', description: 'Learn enough RTL to understand the DUT, then build up from testbenches to reusable UVM.', courses: ['cmos-basics', 'digital-for-vlsi', 'verilog-zero', 'advanced-rtl', 'sv-verification', 'uvm', 'synthesis', 'sta', 'vlsi-interview'] },
  { id: 'physical', label: 'Physical Design', description: 'Connect digital foundations and constraints to timing, implementation, low power, and test.', courses: ['cmos-basics', 'digital-for-vlsi', 'verilog-zero', 'synthesis', 'sta', 'pd-flow', 'low-power', 'dft', 'vlsi-interview'] },
  { id: 'analog', label: 'Analog + DFT', description: 'Start with device and circuit fundamentals, then follow the analog and test-design topics.', courses: ['cmos-basics', 'digital-for-vlsi', 'verilog-zero', 'synthesis', 'sta', 'dft', 'analog-ic', 'vlsi-interview'] },
]
