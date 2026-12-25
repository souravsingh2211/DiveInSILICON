// A state machine with one input x and one output z.
//   { type: 'moore' | 'mealy', states: [{ name, z, next: [on0, on1], out: [on0, on1] }] }   state 0 is the reset state
export const MAX_STATES = 8

/** Finds a bit pattern in a stream. After k matching bits the machine is in state Sk. */
export function detector(pattern, type, overlap) {
  const n = pattern.length
  // The longest start of the pattern that the bits seen so far end with
  const fall = (seen, max) => { let k = Math.min(seen.length, max); while (k && seen.slice(-k) !== pattern.slice(0, k)) k--; return k }
  const count = type === 'moore' ? n + 1 : n
  const states = Array.from({ length: count }, (_, k) => {
    const base = k === n && !overlap ? '' : pattern.slice(0, k)
    const hit = b => base + b === pattern
    const next = ['0', '1'].map(b => {
      if (type === 'moore') return fall(base + b, n)
      return hit(b) ? (overlap ? fall(base + b, n - 1) : 0) : fall(base + b, n - 1)
    })
    return { name: k ? `S${k}` : 'IDLE', z: type === 'moore' && k === n ? 1 : 0, next, out: type === 'mealy' ? ['0', '1'].map(b => (hit(b) ? 1 : 0)) : [0, 0] }
  })
  return { type, states }
}

export const PRESETS = {
  parity: { label: 'Odd number of ones', fsm: { type: 'moore', states: [{ name: 'EVEN', z: 0, next: [0, 1], out: [0, 0] }, { name: 'ODD', z: 1, next: [1, 0], out: [0, 0] }] } },
  rise: { label: 'Rising edge detector', fsm: { type: 'mealy', states: [{ name: 'LOW', z: 0, next: [0, 1], out: [0, 1] }, { name: 'HIGH', z: 0, next: [0, 1], out: [0, 0] }] } },
  div3: { label: 'Divisible by 3', fsm: { type: 'moore', states: [{ name: 'REM0', z: 1, next: [0, 1], out: [0, 0] }, { name: 'REM1', z: 0, next: [2, 0], out: [0, 0] }, { name: 'REM2', z: 0, next: [1, 2], out: [0, 0] }] } },
}

/** One clock. A Moore output belongs to the state after the clock, a Mealy output to the state and bit before it. */
export function step(fsm, s, x) {
  const to = fsm.states[s].next[x]
  return { to, z: fsm.type === 'moore' ? fsm.states[to].z : fsm.states[s].out[x] }
}
export function run(fsm, bits) {
  let s = 0
  return [...bits].map(b => { const r = step(fsm, s, Number(b)), from = s; s = r.to; return { x: Number(b), from, ...r } })
}

/** What would go wrong in the Verilog, or is probably a mistake. */
export function check(fsm) {
  const seen = new Set([0]), todo = [0]
  while (todo.length) for (const t of fsm.states[todo.pop()].next) if (!seen.has(t)) { seen.add(t); todo.push(t) }
  const names = fsm.states.map(s => s.name)
  const bad = fsm.states.findIndex(s => !/^[A-Za-z]\w*$/.test(s.name) || RESERVED.has(s.name) || RESERVED.has(s.name.toLowerCase()))
  const twice = names.find((x, i) => names.indexOf(x) !== i)
  return {
    error: bad >= 0 ? `“${names[bad]}” cannot be a state name. Use letters, digits and _, starting with a letter, and no Verilog keyword.` : twice ? `Two states are called ${twice}.` : '',
    lost: fsm.states.filter((_, i) => !seen.has(i)).map(s => s.name),
  }
}
// Verilog keywords and the names the generated module uses itself
const RESERVED = new Set('always and assign begin buf case default else end endcase endmodule for if initial input inout integer module nand negedge nor not or output parameter localparam posedge reg repeat signed wait while wire xor xnor logic bit do final int return void state next clk rst_n x z fsm tb'.split(' '))

export function fsmVerilog(fsm, encoding, bits) {
  const n = fsm.states.length, w = encoding === 'onehot' ? n : Math.max(1, Math.ceil(Math.log2(n)))
  const pad = Math.max(...fsm.states.map(s => s.name.length))
  const code = i => `${w}'b${(encoding === 'onehot' ? 1 << i : i).toString(2).padStart(w, '0')}`
  const name = i => fsm.states[i].name
  const pick = ([a, b], show) => (a === b ? show(a) : `x ? ${show(b)} : ${show(a)}`)
  const design = `module fsm (
    input            clk, rst_n, x,
    output reg       z
);
    localparam ${fsm.states.map((s, i) => `${s.name.padEnd(pad)} = ${code(i)}`).join(',\n               ')};

    reg [${w - 1}:0] state, next;

    // state register
    always @(posedge clk or negedge rst_n)
        if (!rst_n) state <= ${name(0)};
        else        state <= next;

    // next state
    always @(*)
        case (state)
${fsm.states.map(s => `            ${(s.name + ':').padEnd(pad + 1)} next = ${pick(s.next, name)};`).join('\n')}
            ${'default:'.padEnd(pad + 1)} next = ${name(0)};
        endcase

    // output${fsm.type === 'moore' ? ', from the state alone' : ', from the state and the input'}
    always @(*)
        case (state)
${fsm.states.map(s => `            ${(s.name + ':').padEnd(pad + 1)} z = ${fsm.type === 'moore' ? `1'b${s.z}` : pick(s.out, v => `1'b${v}`)};`).join('\n')}
            ${'default:'.padEnd(pad + 1)} z = 1'b0;
        endcase
endmodule
`
  const seq = bits || '0110100111', want = run(fsm, seq).map(r => r.z).join('')
  const tb = `\`timescale 1ns/1ps
module tb;
    localparam N = ${seq.length};
    reg  clk = 0, rst_n = 0, x = 0;
    wire z;
    reg  [0:N-1] bits = ${seq.length}'b${seq};
    reg  [0:N-1] want = ${seq.length}'b${want};
    integer i, bad;

    fsm dut (.clk(clk), .rst_n(rst_n), .x(x), .z(z));
    always #5 clk = ~clk;

    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb);
        bad = 0;
        #12 rst_n = 1;
        for (i = 0; i < N; i = i + 1) begin
            @(negedge clk) x = bits[i];
            ${fsm.type === 'moore' ? '@(posedge clk) #1;   // Moore: z follows the new state' : '#4;                  // Mealy: z follows x before the clock edge'}
            $display("bit %0d: x=%b z=%b", i + 1, x, z);
            if (z !== want[i]) bad = bad + 1;
        end
        if (bad) $display("FAILED: %0d wrong outputs", bad); else $display("PASS");
        $finish;
    end
endmodule
`
  return { design, tb }
}
