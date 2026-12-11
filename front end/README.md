# FraudShield Front End

A lightweight analyst review console built with HTML, CSS, and JavaScript.

## Run

From the repository root:

```powershell
python -m http.server 5500 --directory "front end"
```

Open `http://localhost:5500`.

The frontend calls `http://localhost:8080` by default. To use another API URL,
set `window.FRAUDSHIELD_API_URL` before `app.js` loads in `index.html`.

## Features

- Login or create an account
- View unreviewed flagged transactions
- Confirm fraud or mark a false alarm
- View confirmed and false-alarm cases
- Session-based JWT handling
- Responsive classic editorial design

The backend must be running and the frontend must be served from
`http://localhost:5500` or `http://127.0.0.1:5500` because Spring Security
allows those origins for local development.
