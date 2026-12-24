// Opens the Sili assistant from anywhere. With a question, Sili answers it straight away.
export const OPEN_CHAT = 'dis:open-chat'
export const openChat = (question = '') => window.dispatchEvent(new CustomEvent(OPEN_CHAT, { detail: { question } }))
