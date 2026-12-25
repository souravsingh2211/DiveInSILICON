import { useState } from 'react'
import { isRtl, openPlayground, toPad } from './playground/playground'
import './CodeBlock.css'

const WORDS = {
  v: 'module|endmodule|input|output|inout|wire|reg|logic|bit|int|integer|parameter|localparam|assign|always|always_ff|always_comb|always_latch|initial|begin|end|if|else|case|casez|casex|endcase|default|for|while|repeat|forever|posedge|negedge|or|and|not|function|endfunction|task|endtask|generate|endgenerate|genvar|signed|unsigned|typedef|enum|struct|packed|interface|endinterface|modport|class|endclass|extends|virtual|new|rand|randc|constraint|covergroup|endgroup|coverpoint|cross|property|endproperty|sequence|endsequence|assert|assume|cover|import|package|endpackage|program|endprogram|return|void|string|automatic|static|wait|disable|fork|join|join_any|join_none',
  py: 'def|class|return|if|elif|else|for|while|in|not|and|or|import|from|as|with|try|except|raise|True|False|None|lambda|yield|pass|break|continue|assert',
  tcl: 'set|if|else|foreach|proc|puts|expr|create_clock|set_input_delay|set_output_delay|set_false_path|set_multicycle_path|set_clock_uncertainty|set_property|get_ports|get_pins|get_clocks|get_cells',
}
const KIND = { verilog: 'v', systemverilog: 'v', sv: 'v', v: 'v', vh: 'v', python: 'py', py: 'py', tcl: 'tcl', sdc: 'tcl', xdc: 'tcl' }

// Small highlighter: comments, strings, numbers and keywords. Returns React nodes, never HTML.
function paint(code, kind) {
  if (!kind) return code
  const note = kind === 'v' ? '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/' : '#[^\\n]*'
  const re = new RegExp(`(${note})|("(?:[^"\\\\\\n]|\\\\.)*")|(\\d*'s?[bodhBODH][0-9a-fA-F_xzXZ?]+|\\b\\d[\\d_.]*\\b)|([\`$]\\w+)|\\b(${WORDS[kind]})\\b`, 'g')
  const out = []
  let at = 0, m
  while ((m = re.exec(code))) {
    if (m.index > at) out.push(code.slice(at, m.index))
    out.push(<span key={m.index} className={['cb-note', 'cb-str', 'cb-num', 'cb-sys', 'cb-key'][m.slice(1).findIndex(Boolean)]}>{m[0]}</span>)
    at = m.index + m[0].length
  }
  out.push(code.slice(at))
  return out
}

/** Code with Copy, and for RTL a button that opens it in the playground panel. run overrides what that button does, plain leaves it out. */
export default function CodeBlock({ code, lang, title, name, run, plain }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* clipboard blocked */ }
  }
  const go = plain ? null : run || (isRtl(lang, code) && /\bmodule\b/.test(code) ? () => openPlayground(toPad(code, title)) : null)
  return (
    <div className="cb">
      <div className="cb-bar">
        <span>{name || lang || 'code'}</span>
        <button type="button" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        {go && <button type="button" className="cb-try" onClick={go}>Try it</button>}
      </div>
      <pre tabIndex={0}><code>{paint(code, KIND[(lang || '').toLowerCase()] || (go ? 'v' : ''))}</code></pre>
    </div>
  )
}
