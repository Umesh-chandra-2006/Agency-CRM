# Agency CRM

Leads, outreach, pipeline, proposals, projects, invoices and the partner split for a small agency, in one page. Plain HTML, CSS and JavaScript, with no build step.

## Running it
- **In Claude:** publish it as an artifact. Records are stored in the artifact's database and shared with its Editors.
- **On a computer:** open `index.html`. Records are saved in that browser only, so download a backup from Setup regularly.

## Tests
`npm test` (Node 22 or later, nothing to install).

## Where things are
| File | What it holds |
|---|---|
| `js/store.js` | Data, saving, dates and money |
| `js/rules.js` | Stages, lead scoring, contact limits, messages, starter packages |
| `js/forms.js` | Every form and its checks, CSV import |
| `js/client.js` | Client page and message composer |
| `js/outreach.js` | Sending queue and follow-ups |
| `js/proposals.js` | Proposal builder and what happens on a yes |
| `js/money.js` | Invoices, payments, partner split, PDFs |
| `js/views.js` | Today, Leads, Pipeline, Projects, Numbers, Setup |
| `js/ai.js` | Drafting and lead search with Claude |
| `js/app.js` | Navigation, buttons, start-up |

## Money rules
- A payment reduces an invoice only when it is linked to it and in the same currency.
- Tax collected on an invoice is kept out of the partners' profit. When you pay it, add an expense of type "Tax handed to the government".
- Invoice and proposal numbers are reserved in the shared data, so two people never get the same one.
- A monthly plan that was not billed stays on Today, one invoice for each missed month, oldest first.
- Someone who is no longer a partner stays in the split table while they still hold money. Record a transfer to clear it.
