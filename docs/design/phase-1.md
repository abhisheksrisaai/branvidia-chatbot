# Phase 1 design direction

An original, light editorial site and focused business-discovery workspace. Violet is the primary action colour; neutral surfaces keep the conversation readable. Manrope is bundled locally through Fontsource (OFL license in its package). No remote fonts or copied Branvidia dashboard assets.

Website → compact assistant → expanded workspace. Desktop workspace: navigation | conversation | business context. Narrow screens: navigation above one selected view. Drafts survive view changes within the workspace; they are deliberately not stored across reloads or devices.

The generated speech sculpture is decorative brand storytelling, never customer evidence. Lucide icons and interface geometry remain code-native. Text remains real HTML. Semantic buttons, named dialogs and focus handling use Radix Primitives; custom styling uses shared CSS tokens and the installed Tailwind utility pipeline. A shadcn registry layer is deferred until a later feature benefits from it; no unused component library is scaffolded.

Persistent availability copy explains disabled chat/voice. Google information is a dismissible disclosure with no authorization action. The report is an eight-section outline, not fabricated results. There is no login gate, fake business or staged success state.

Design references previously researched: [Untitled UI chatbot](https://dribbble.com/shots/26961204-AI-chatbot-Untitled-UI), [AI Web Chatbot Dashboard](https://dribbble.com/shots/27492399-AI-Web-Chatbot-Dashboard). These informed compact conversation and contextual panels; no layouts or assets were copied. Modal behaviour follows the [WAI dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).
