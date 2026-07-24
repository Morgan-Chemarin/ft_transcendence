# Privacy Policy

_Last updated: 16 July 2026_

Blindspot is an online chess game built by the **Beyond the Board** team as a student project at 42. This page explains what personal data we hold about you, why we have it, and what you can do about it. We've tried to keep it short and in plain language.

If something here isn't clear, reach out to the Beyond the Board team.

## Who's responsible for your data

Blindspot is a non-commercial student project. The people responsible for it are the Beyond the Board development team, and any question about your data goes to them.

## What we collect

**When you create an account**
- a username — you choose it (letters, numbers, `_` and `-` only)
- an email address
- a password. We never store this in plain text. It's hashed with bcrypt before it ever reaches the database, so even we can't read it back.

If you sign in with Google instead, we receive the basic profile information Google returns (your email and a provider account id) so we can create or match your account. We don't get your Google password.

**When you play**
- your games against other players: who played, the result, the moves, and when it happened
- your friends list
- the messages you send through the in-app chat

**Behind the scenes**
- sign-in tokens. A short-lived access token lives in your browser; a longer-lived refresh token is kept as a cookie (HttpOnly, so scripts can't read it) and, on our side, only as a hash.
- the date you signed up.

We don't collect anything you don't give us. No tracking pixels, no analytics, no advertising IDs.

## A word about games against the computer

When you play the AI, everything runs in your browser — the bot is compiled to WebAssembly and plays locally. The server never sees those games. Nothing about a practice game against the AI is sent to us or stored anywhere.

## Why we use your data

- to create and run your account
- to sign you in and keep you signed in
- to let you play against other people, and to show your game history
- to power the friends list and chat
- to send you the occasional account email (verifying your address, resetting your password)

That's it. We don't use it for anything else.

## Cookies

We use exactly one cookie: `refreshToken`. It's what keeps you logged in between visits. It's marked HttpOnly and SameSite=strict — in plain terms, other sites can't use it and page scripts can't read it. Your access token itself is kept only in memory in the app — never written to disk — and is re-issued from the refresh cookie whenever the page reloads.

No third-party cookies, no ad cookies.

## Who we share it with

We don't sell, rent, or trade your data. It stays on our server, with two exceptions needed to make the app work:

- **Email delivery.** When we send you an account email, your address is passed to our email provider (Resend) so they can deliver it.
- **Google sign-in.** If you choose to sign in with Google, that exchange happens with Google under their own privacy terms.

## How long we keep it

Account data stays for as long as your account exists. Expired sign-in tokens are rotated out and dropped automatically as you use the app.

## Your rights

You can:

- **See your data.** Your profile page shows the information we hold about you — your username, email, the date you joined, and your game history.
- **Correct it.** Edit your username or email from your profile at any time.

If you're in the EU, you can also complain to a data protection authority. In France that's the CNIL.

## Keeping it safe

Passwords are hashed with bcrypt. Refresh tokens are hashed too, so even a database leak wouldn't hand anyone a working session. In production, all traffic goes over HTTPS.

## Changes to this policy

This is a living document and it'll change as the project grows. When we change something that matters, we'll update the date at the top.

## Contact

Questions about your data go to the Beyond the Board team — this is a 42 student project, not a company.
