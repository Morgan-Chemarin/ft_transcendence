# Privacy Policy

Last updated: 19th july 2026

If something here isn't clear, just ask the Beyond the board team.

## Who's responsible for your data

For now, the people behind the project are the development team, and questions go to beyond.the.board@mail.com

## What we collect

**When you create an account**
- a username — you choose it (3 to 20 characters, letters, numbers, `_` and `-` only)
- an email address, which has to be a real one.
- a password. We never store this in plain text. It's hashed with bcrypt before it ever reaches the database.

**If you sign in with Google instead**
- we ask Google for your email address and your public profile. What we keep is your email, the display name Google gives us, and your Google account ID — that ID is what lets us recognise you next time. There's no password on our side in that case.

**Your profile**
- an avatar, if you upload one. It's stored as an image file on our server. Replace it and the old one is deleted.
- the date you signed up.

**When you play**
- your games against other people: who played, the result, every move, the board positions, the clocks, and when it happened
- whether you're online or offline, and whether you're idle, in the queue, or in a game.

**When you use the social features**
- your friend list and any pending friend requests
- your private messages: who sent them, to whom, the text itself. They're stored in the database as written — we don't encrypt message content.
- the list of people you've blocked

**Behind the scenes**
- sign-in tokens. A refresh token is kept as a cookie in your browser (HttpOnly, so page scripts can't read it) and, on our side, only as a hash. The short-lived access token lives in your browser's memory only — it's gone when you close the tab, and it's never written to disk.
- email verification and password reset tokens, also stored only as hashes, with an expiry date.
- ordinary server logs: request identifiers, the user ID involved, and what was called. Enough to debug a problem, no message contents.

We don't collect anything you don't give us. No tracking pixels, no analytics, no advertising IDs.

## A word about games against the computer

The chess engine itself runs entirely in your browser — it's compiled to WebAssembly and thinks locally. Your moves are still sent to our server, because the server is what validates them, and a practice game is stored in the database for as long as you're playing it.

The difference is that it doesn't stick around: as soon as the game ends, or you close the tab, or you leave, that game is deleted. Practice games never appear in your history and never count toward anything.

## Why we use your data

- to create and run your account, and to verify your email address
- to sign you in and keep you signed in
- to let you play, to referee your games, and to show your history and replays
- to run the social features: friends, presence, private messages, blocking
- to keep the service working — debugging, and dealing with abuse

That's it. We don't use it for anything else, and we don't profile you.

## Cookies and local storage

We use exactly one cookie: `refreshToken`. It's what keeps you logged in between visits. It's HttpOnly (page scripts can't read it) and, in production, `Secure` (HTTPS only).

We don't store anything in localStorage. No third-party cookies, no ad cookies, no analytics.

## Who we share it with

We keep your data on our own server. Two exceptions, both necessary to make the thing work:

- **Resend**, our email provider, receives your email address and the message body whenever we send you a verification or password-reset email.
- **Google**, if — and only if — you choose to sign in with Google. Signing in tells Google you're using this service, and Google's own privacy policy applies to their side of that exchange.

Beyond those two, nothing is sold, rented, or passed to anyone.

## How long we keep it

- **Your account, your games, your messages**: as long as the account exists. We don't run any automatic deletion. Manual deletion is possible on demand.
- **Practice games against the computer**: deleted the moment the game ends.
- **Refresh tokens**: deleted when you log out, and replaced each time they're used. Logging out everywhere clears all of them at once.
- **Email verification and password reset tokens**: deleted once used, and they expire on their own anyway.
- **Old avatars**: deleted as soon as you upload a new one.

## Your rights

You can:

- **See your data.** Your profile page shows what we hold about you (`GET /users/me`).
- **Correct it.** Change your username or your email address from your profile (`PATCH /users/me`).

For anything else, write to us at beyond.the.board@mail.com

## Keeping it safe

Passwords are hashed with bcrypt. Refresh tokens and email tokens are hashed too, so a database leak wouldn't hand anyone a working session or a valid reset link. Traffic between your browser and us goes over HTTPS, terminated at our nginx front. Every input is validated on the server, not just in the page. And other players never see your email address: looking up a profile returns a username, an avatar and an online status, nothing more.

## Changes to this policy

The project is still moving, so this page will change with it. When we change something that matters, we'll update the date at the top.

## Contact

beyond.the.board@mail.com
