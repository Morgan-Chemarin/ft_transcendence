# Privacy Policy

_Last updated: [TODO: date]_

ft_transcendence is an online chess game built as a student project at 42 [TODO: campus]. This page explains what personal data we hold about you, why we have it, and what you can do about it. We've tried to keep it short and in plain language.

If something here isn't clear, just ask: [TODO: contact email].

## Who's responsible for your data

[TODO: name the data controller — the team, the school, or a named student.] For now, the people behind the project are the development team, and questions go to [TODO: contact email].

## What we collect

**When you create an account**
- a username — you choose it (letters, numbers, `_` and `-` only)
- an email address
- a password. We never store this in plain text. It's hashed with bcrypt before it ever reaches the database, so even we can't read it back.

**When you play**
- your games: who played, the result, the moves, and when it happened
- your friends list — [TODO: confirm, the friends feature is still in progress]

**Behind the scenes**
- sign-in tokens. A short-lived access token lives in your browser; a longer-lived refresh token is kept as a cookie (HttpOnly, so scripts can't read it) and, on our side, only as a hash.
- the date you signed up.

We don't collect anything you don't give us. No tracking pixels, no analytics, no advertising IDs.

[TODO: if OAuth login (Google / 42) ships, mention the basic profile info the provider returns.]

## A word about games against the computer

When you play the AI, everything runs in your browser — the bot is compiled to WebAssembly and plays locally. The server never sees those games. Nothing about a practice game against the AI is sent to us or stored anywhere.

## Why we use your data

- to create and run your account
- to sign you in and keep you signed in
- to let you play, and to show your history and stats
- [TODO: chat and friends, once those land]

That's it. We don't use it for anything else.

## Cookies and local storage

We use exactly one cookie: `refreshToken`. It's what keeps you logged in between visits. It's marked HttpOnly and SameSite=strict — in plain terms, other sites can't use it and page scripts can't read it. We also keep your access token in your browser's localStorage so the app knows you're signed in.

No third-party cookies, no ad cookies. [TODO: confirm once the analytics decision is final — current plan is none.]

## How long we keep it

[TODO: decide and write down retention periods.] The baseline idea: account data stays until you delete your account, and expired tokens get rotated out and dropped along the way.

## Who we share it with

Nobody. Your data stays on our server and isn't sold, rented, or passed to third parties. [TODO: if the app ends up hosted on an external provider, name it here.]

## Your rights

You can:

- **See your data.** Your profile shows everything we hold, and you can download the whole thing as a JSON file. (Under the hood that's `GET /users/me/gdpr`.)
- **Correct it.** Edit your username or email from your profile (`PATCH /users/me`).
- **Delete it.** `DELETE /users/me`. [TODO: still need to wire the delete button on the profile page — the backend side is already done.]

If you're in the EU, you can also complain to a data protection authority. In France that's the CNIL.

## What "delete" actually means here

We don't erase your row from the database, because your games are linked to other players' history and removing them would break theirs. Instead we **anonymize** you: your username becomes `deleted_user_<id>`, your email and password are wiped, the account is flagged as anonymized, and every active session is cut off. After that there's nothing left that points back to you.

## Keeping it safe

Passwords are hashed with bcrypt. Refresh tokens are hashed too, so even a database leak wouldn't hand anyone a working session. Traffic goes over HTTPS in production. [TODO: add anything else once the infra is locked down.]

## Changes to this policy

This is an early draft and it'll change as the project grows. When we change something that matters, we'll update the date at the top.

## Contact

[TODO: contact email or channel.]
