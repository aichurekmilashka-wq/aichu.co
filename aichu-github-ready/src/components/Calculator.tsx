import { useState } from "react"

const operators = ["+", "−", "×", "÷"] as const
type Operator = typeof operators[number]
type Calculation = {
  display: string
  total: number
  operator: Operator | null
  replace: boolean
}

const initial: Calculation = { display: "0", total: 0, operator: null, replace: true }

function calculate(left: number, operator: Operator, right: number) {
  switch (operator) {
    case "+": return left + right
    case "−": return left - right
    case "×": return left * right
    case "÷": return left / right
  }
}

function isOperator(key: string): key is Operator {
  return operators.some(operator => operator === key)
}

function press(state: Calculation, key: string): Calculation {
  const { display, total, operator, replace } = state
  if (key === "AC") return initial
  if (/^\d$/.test(key) || key === ".") {
    const current = replace ? "0" : display
    if (key === "." && current.includes(".")) return state
    if (current.length >= 12) return state
    const next = current === "0" && key !== "." ? key : current + key
    return { ...state, display: next, replace: false }
  }
  if (key === "⌫") {
    if (replace) return state
    return { ...state, display: display.slice(0, -1) || "0" }
  }
  if (display === "error" || (key === "=" && (!operator || replace))) return state
  const input = Number(display)
  const result = replace ? total : operator ? calculate(total, operator, input) : input
  if (!Number.isFinite(result)) return { ...initial, display: "error" }
  const rounded = Number(result.toPrecision(12))
  const formatted = String(rounded)
  return {
    display: formatted.length > 14 ? rounded.toExponential(6) : formatted,
    total: rounded,
    operator: isOperator(key) ? key : null,
    replace: true,
  }
}

const keys = ["AC", "⌫", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ".", "="]
const keyboardKeys: Record<string, string> = {
  "*": "×", "/": "÷", "-": "−", ",": ".", Enter: "=", Backspace: "⌫", Delete: "AC",
}

export function Calculator({ text }: { text: (ru: string, en: string, ky: string) => string }) {
  const [state, setState] = useState(initial)
  const labels: Record<string, string> = {
    AC: text("Сбросить", "Clear", "Тазалоо"),
    "⌫": text("Удалить цифру", "Delete digit", "Цифраны өчүрүү"),
  }

  function enter(key: string) {
    setState(current => press(current, key))
  }

  return <div className="desk-calculator" onKeyDown={event => {
    if (event.altKey || event.ctrlKey || event.metaKey ||
      (event.key === "Enter" && event.target instanceof HTMLButtonElement)) return
    const key = keyboardKeys[event.key] ?? event.key
    if (!keys.includes(key)) return
    event.preventDefault()
    enter(key)
  }}>
    <output tabIndex={-1} className="desk-calculator-display" aria-label={text("Результат", "Result", "Жыйынтык")}>
      {state.display === "error" ? text("Ошибка", "Error", "Ката") : state.display.replace(".", text(",", ".", ","))}
    </output>
    <div className="desk-calculator-keys">
      {keys.map(key => <button key={key} type="button" data-key={key}
        aria-label={labels[key]} aria-pressed={isOperator(key) ? state.operator === key : undefined} onClick={() => enter(key)}>
        {key === "." ? text(",", ".", ",") : key}
      </button>)}
    </div>
  </div>
}
