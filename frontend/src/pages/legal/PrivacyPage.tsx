import { CAMPUS, CONTACT_EMAIL, Code, LegalLayout, List, P, Section, Lead } from "./LegalLayout";

export function PrivacyPage(): JSX.Element {
  return (
    <LegalLayout
      title="Privacy Policy"
      intro={
        <>
          <P>
            Blindspot is an online chess game built as a student project at 42 {CAMPUS}. This page
            explains what personal data we hold about you, why we have it, and what you can do about
            it. We&rsquo;ve tried to keep it short and in plain language.
          </P>
          <P>If something here isn&rsquo;t clear, just ask: {CONTACT_EMAIL}.</P>
        </>
      }
    >
      <Section title="Who's responsible for your data">
        <P>
          [FILL IN: name the data controller &mdash; the team, the school, or a named student.] For
          now, the people behind the project are the development team, and questions go to{" "}
          {CONTACT_EMAIL}.
        </P>
      </Section>

      <Section title="What we collect">
        <Lead>When you create an account</Lead>
        <List>
          <li>
            a username &mdash; you choose it (3 to 20 characters, letters, numbers, <Code>_</Code>{" "}
            and <Code>-</Code> only)
          </li>
          <li>
            an email address, which has to be a real one: we send a verification link to it, and
            it&rsquo;s the only way to reset a forgotten password
          </li>
          <li>
            a password. We never store this in plain text. It&rsquo;s hashed with bcrypt before it
            ever reaches the database, so even we can&rsquo;t read it back.
          </li>
        </List>

        <Lead>If you sign in with Google instead</Lead>
        <List>
          <li>
            we ask Google for your email address and your public profile. What we keep is your
            email, the display name Google gives us, and your Google account ID &mdash; that ID is
            what lets us recognise you next time. There&rsquo;s no password on our side in that
            case.
          </li>
        </List>

        <Lead>Your profile</Lead>
        <List>
          <li>
            an avatar, if you upload one. It&rsquo;s stored as an image file on our server. Replace
            it and the old one is deleted.
          </li>
          <li>the date you signed up, and whether your email has been verified.</li>
        </List>

        <Lead>When you play</Lead>
        <List>
          <li>
            your games against other people: who played, the result, every move, the board
            positions, the clocks, and when it happened
          </li>
          <li>
            whether you&rsquo;re online or offline, and whether you&rsquo;re idle, in the queue, or
            in a game. Other players see this &mdash; that&rsquo;s the point of it.
          </li>
        </List>

        <Lead>When you use the social features</Lead>
        <List>
          <li>your friend list and any pending friend requests</li>
          <li>
            your private messages: who sent them, to whom, the text itself, when they were sent and
            when they were read. They&rsquo;re stored in the database as written &mdash; we
            don&rsquo;t encrypt message content, and in principle someone with database access could
            read it. Don&rsquo;t put anything sensitive in there.
          </li>
          <li>the list of people you&rsquo;ve blocked</li>
        </List>

        <Lead>Behind the scenes</Lead>
        <List>
          <li>
            sign-in tokens. A refresh token is kept as a cookie in your browser (HttpOnly, so page
            scripts can&rsquo;t read it) and, on our side, only as a hash. The short-lived access
            token lives in your browser&rsquo;s memory only &mdash; it&rsquo;s gone when you close
            the tab, and it&rsquo;s never written to disk.
          </li>
          <li>
            email verification and password reset tokens, also stored only as hashes, with an expiry
            date.
          </li>
          <li>
            ordinary server logs: request identifiers, the user ID involved, and what was called.
            Enough to debug a problem, no message contents.
          </li>
        </List>

        <P>
          We don&rsquo;t collect anything you don&rsquo;t give us. No tracking pixels, no analytics,
          no advertising IDs.
        </P>
      </Section>

      <Section title="A word about games against the computer">
        <P>
          The chess engine itself runs entirely in your browser &mdash; it&rsquo;s compiled to
          WebAssembly and thinks locally. Your moves are still sent to our server, because the server
          is what validates them, and a practice game is stored in the database for as long as
          you&rsquo;re playing it.
        </P>
        <P>
          The difference is that it doesn&rsquo;t stick around: as soon as the game ends, or you
          close the tab, or you leave, that game is deleted. Practice games never appear in your
          history and never count toward anything.
        </P>
      </Section>

      <Section title="Why we use your data">
        <List>
          <li>to create and run your account, and to verify your email address</li>
          <li>to sign you in and keep you signed in</li>
          <li>to let you play, to referee your games, and to show your history and replays</li>
          <li>to run the social features: friends, presence, private messages, blocking</li>
          <li>to keep the service working &mdash; debugging, and dealing with abuse</li>
        </List>
        <P>
          That&rsquo;s it. We don&rsquo;t use it for anything else, and we don&rsquo;t profile you.
        </P>
      </Section>

      <Section title="Cookies and local storage">
        <P>
          We use exactly one cookie: <Code>refreshToken</Code>. It&rsquo;s what keeps you logged in
          between visits. It&rsquo;s HttpOnly (page scripts can&rsquo;t read it) and, in production,{" "}
          <Code>Secure</Code> (HTTPS only). It&rsquo;s set as <Code>SameSite=strict</Code> when you
          log in with a password; the one issued at the end of a Google sign-in is{" "}
          <Code>SameSite=lax</Code>, because a <Code>strict</Code> cookie wouldn&rsquo;t survive
          Google redirecting you back to us.
        </P>
        <P>
          We don&rsquo;t store anything in localStorage. No third-party cookies, no ad cookies, no
          analytics.
        </P>
      </Section>

      <Section title="Who we share it with">
        <P>
          We keep your data on our own server. Two exceptions, both necessary to make the thing work:
        </P>
        <List>
          <li>
            <strong className="text-white">Resend</strong>, our email provider, receives your email
            address and the message body whenever we send you a verification or password-reset
            email.
          </li>
          <li>
            <strong className="text-white">Google</strong>, if &mdash; and only if &mdash; you
            choose to sign in with Google. Signing in tells Google you&rsquo;re using this service,
            and Google&rsquo;s own privacy policy applies to their side of that exchange.
          </li>
        </List>
        <P>Beyond those two, nothing is sold, rented, or passed to anyone.</P>
      </Section>

      <Section title="How long we keep it">
        <List>
          <li>
            <strong className="text-white">Your account, your games, your messages</strong>: as long
            as the account exists. We don&rsquo;t run any automatic deletion.
          </li>
          <li>
            <strong className="text-white">Practice games against the computer</strong>: deleted the
            moment the game ends.
          </li>
          <li>
            <strong className="text-white">Refresh tokens</strong>: deleted when you log out, and
            replaced each time they&rsquo;re used. Logging out everywhere clears all of them at once.
          </li>
          <li>
            <strong className="text-white">Email verification and password reset tokens</strong>:
            deleted once used, and they expire on their own anyway.
          </li>
          <li>
            <strong className="text-white">Old avatars</strong>: deleted as soon as you upload a new
            one.
          </li>
        </List>
        <P>
          Bear in mind this is a student project under active development: the database may be reset
          entirely between versions.
        </P>
      </Section>

      <Section title="Your rights">
        <P>You can:</P>
        <List>
          <li>
            <strong className="text-white">See your data.</strong> Your profile page shows what we
            hold about you (<Code>GET /users/me</Code>).
          </li>
          <li>
            <strong className="text-white">Correct it.</strong> Change your username or your email
            address from your profile (<Code>PATCH /users/me</Code>).
          </li>
        </List>
        <P>For anything else, write to us at {CONTACT_EMAIL}.</P>
      </Section>

      <Section title="Keeping it safe">
        <P>
          Passwords are hashed with bcrypt. Refresh tokens and email tokens are hashed too, so a
          database leak wouldn&rsquo;t hand anyone a working session or a valid reset link. Traffic
          between your browser and us goes over HTTPS, terminated at our nginx front. Every input is
          validated on the server, not just in the page. And other players never see your email
          address: looking up a profile returns a username, an avatar and an online status, nothing
          more.
        </P>
        <P>
          We&rsquo;re students, not a security company. We&rsquo;ve done what we know how to do; we
          can&rsquo;t promise it&rsquo;s airtight.
        </P>
      </Section>

      <Section title="Changes to this policy">
        <P>
          The project is still moving, so this page will change with it. When we change something
          that matters, we&rsquo;ll say so here.
        </P>
      </Section>

      <Section title="Contact">
        <P>{CONTACT_EMAIL}</P>
      </Section>
    </LegalLayout>
  );
}
