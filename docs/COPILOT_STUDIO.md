# Copilot Studio agent: setup guide

Goal: a Copilot Studio agent that answers terminal-support questions and opens tickets by calling the **same** Node API the web app uses (`/api/chat`, `/api/tickets`).

> Menu names in Microsoft products change often. If a label differs slightly, look for the closest match.

## 0. Prerequisites
- A **Microsoft work or school account** (college email) that can start a Copilot Studio trial. Personal Outlook/Hotmail accounts usually cannot. Check this FIRST, before building anything else.
- Both local services working (Python on 8000, Node on 3001).
- Start the trial only once the API works, because trials are time-limited.

## 1. Give the API a public HTTPS address
Copilot Studio runs in the cloud, so `localhost` will not work. Pick one:

**Option A: temporary tunnel (fastest, for the demo/video)**
- Use a dev tunnel or ngrok on port **3001**. You get an address like `https://abc123.ngrok-free.app`.

**Option B: free hosting**
- Deploy `ticket-service` to Render (free web service) and `ai-service` as a second service. Set the env var `AI_SERVICE_URL` on the Node service to the Python service's URL. Free instances sleep when idle, so the first request can be slow.

Test it in a browser: `https://YOUR-HOST/health` should return `{"status":"ok"...}`.

## 2. Edit the OpenAPI file
Open `ticket-service/openapi.yaml` and replace:
```
host: YOUR-PUBLIC-HOST.example.com
```
with your host **without** `https://` (e.g. `abc123.ngrok-free.app`).

## 3. Create the custom connector
1. Go to the Power Apps / Power Automate maker portal → **Custom connectors** → **New custom connector** → **Import an OpenAPI file**.
2. Upload `openapi.yaml`, name it **SmartServe API**, and finish creating it.
3. Authentication: **No authentication** (demo only).
4. Use the **Test** tab to run `AskSupportAssistant` with `{"text": "receipt printer not working"}` and confirm you get an answer.

## 4. Create the agent
1. In Copilot Studio → **Create** → **New agent**.
2. Name: **SmartServe Support Agent**.
3. Instructions (paste):

```
You are SmartServe, a support copilot for ATM and self-service terminal operators.
When the user describes a terminal problem, call the AskSupportAssistant action with their description.
Present the answer clearly, and always mention the document and section it came from.
If the response says answered=false, tell the user you could not find reliable information and recommend escalating to a support engineer. Never invent troubleshooting steps.
If the user asks you to open a ticket (or the issue is Critical/High), call AskSupportAssistant with create_ticket=true and report the ticket ID and status.
Remind the user that tickets are reviewed by a human engineer before action is taken.
For ticket lookups, use GetTicket with the ticket ID (e.g. SS-1001).
```

4. **Tools / Actions** → **Add a tool** → choose your **SmartServe API** connector and add: `AskSupportAssistant`, `CreateTicket`, `GetTicket`, `ListTickets`.
5. Turn **generative orchestration** on so the agent decides when to call each tool.

## 5. Test prompts
- "Our ATM has a receipt printing failure. Help me and open a ticket."
- "What is the status of ticket SS-1001?"
- "The terminal shows host connection lost." *(should cite the network manual)*
- "How do I bake a cake?" *(should decline, not invent)*

## 6. Record a demo (do this immediately)
Trials expire. Record a 2-minute screen capture of the agent calling the connector and showing the ticket ID, then show the same ticket in the React **Tickets** tab. That one video proves the end-to-end story even after the trial ends.

## 7. Optional: Power Automate (low-code workflow)
Create a flow triggered by **"When a ticket is created"** (poll `ListTickets` on a schedule) that posts a Teams message or sends an email for any **Critical** ticket.

## Troubleshooting
| Problem | Fix |
|---|---|
| Connector test returns 502 | Node cannot reach Python. Check `AI_SERVICE_URL`. |
| Timeout on first call | Free hosting was asleep. Retry after ~30s. |
| Import errors | Make sure `host` has no `https://` and `schemes` is `https`. |
| Cannot start a trial | Your account type isn't eligible. Try a college/work account, or present the OpenAPI contract and the React app instead. |
