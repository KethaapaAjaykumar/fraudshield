# FraudShield Front End

A lightweight analyst review console built with HTML, CSS, and JavaScript.

## Run

From the repository root:

```powershell
python -m http.server 5500 --directory "front end"
```

Open `http://localhost:5500`.

The frontend calls `http://localhost:8080` when opened from localhost.
For a hosted frontend, `config.js` uses
`https://fraudshield-app-0z3q.onrender.com`. Change that URL in `config.js` if
your backend has a different hostname.

## Features

- Facebook-inspired dashboard layout
- Login or create an account
- Review unreviewed, confirmed-fraud, and false-alarm cases
- Submit a transaction manually
- Generate normal, high-risk, location-jump, and velocity mock cases
- Confirm fraud or mark a false alarm
- Session-based JWT handling
- Responsive desktop and mobile layout

The backend must be running and the frontend must be served from
`http://localhost:5500` or `http://127.0.0.1:5500` because Spring Security
allows those origins for local development.
