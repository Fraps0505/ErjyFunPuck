# Erjy Fun Cup Waiver Static Web App

## Files
- `index.html` — waiver page and acknowledgement form
- `styles.css` — responsive formatting
- `app.js` — validation and Power Automate submission
- `logo.jpeg` — logo extracted from the supplied waiver document

## Recommended acknowledgement method
Use a typed full legal name plus a mandatory agreement checkbox. This is simpler and more searchable than a drawn signature. The submitted record also includes the waiver version, UTC timestamp, event, source URL, and browser user agent.

A drawn signature can be added later, but it creates larger records and does not by itself prove identity better than a typed-name acknowledgement tied to an authenticated user.

## Setup
1. Create a Power Automate flow with the trigger **When an HTTP request is received**.
2. Use the JSON schema below in the trigger.
3. Create a Dataverse row using the received fields.
4. Add a **Response** action with HTTP status `200` and body:

```json
{
  "success": true,
  "acknowledgementId": "@{outputs('Add_a_new_row')?['body/<primary-key-logical-name>']}"
}
```

5. Copy the generated HTTP POST URL.
6. In `app.js`, replace:

```js
flowUrl: "PASTE_POWER_AUTOMATE_HTTP_POST_URL_HERE"
```

7. Upload all four files to the root of the Azure Static Web App repository.

## Power Automate trigger JSON schema

```json
{
  "type": "object",
  "properties": {
    "waiverVersion": { "type": "string" },
    "waiverTitle": { "type": "string" },
    "eventName": { "type": "string" },
    "participantType": { "type": "string" },
    "playerName": { "type": "string" },
    "playerEmail": { "type": "string" },
    "guardianName": { "type": ["string", "null"] },
    "guardianEmail": { "type": ["string", "null"] },
    "signedByName": { "type": "string" },
    "accepted": { "type": "boolean" },
    "submittedUtc": { "type": "string" },
    "sourceUrl": { "type": "string" },
    "userAgent": { "type": "string" }
  },
  "required": [
    "waiverVersion",
    "waiverTitle",
    "eventName",
    "participantType",
    "playerName",
    "playerEmail",
    "signedByName",
    "accepted",
    "submittedUtc"
  ]
}
```

## Suggested Dataverse table
Table name: `Waiver Acknowledgements`

| Column | Type |
|---|---|
| Acknowledgement ID | Autonumber or GUID primary key |
| Waiver Version | Text |
| Waiver Title | Text |
| Event Name | Text |
| Participant Type | Choice or text |
| Player Name | Text |
| Player Email | Email or text |
| Guardian Name | Text |
| Guardian Email | Email or text |
| Signed By Name | Text |
| Accepted | Yes/No |
| Submitted UTC | Date and time |
| Source URL | Multiple lines of text |
| User Agent | Multiple lines of text |

## Flow-side checks
Do not rely only on browser validation. Before creating the row, verify:
- `accepted` equals `true`
- required names and emails are not blank
- `waiverVersion` equals the version currently accepted by the flow
- for a minor, guardian name and email are present

For duplicate control, search Dataverse for the same player email + event name + waiver version before creating another row. Either return the existing acknowledgement ID or create a replacement record according to your process.

## Existing authentication integration
If the page is already behind your authentication portal, set this object before `app.js` loads to prefill player name and email:

```html
<script>
  window.waiverUser = {
    name: "Authenticated User Name",
    email: "authenticated.user@example.com"
  };
</script>
```

Replace the hard-coded example values with values from your existing session code. The flow should still record the authenticated identity separately when available, rather than trusting only editable browser fields.

## Legal review
The waiver wording was transferred from the supplied document without substantive edits. Have the final electronic acknowledgement process and treatment of minors reviewed by counsel before production use.
