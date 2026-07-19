import { CAMPUS, CONTACT_EMAIL, LegalLayout, List, P, Section } from "./LegalLayout";

export function TermsPage(): JSX.Element {
  return (
    <LegalLayout
      title="Terms of Service"
      intro={
        <>
          <P>
            These are the ground rules for using Blindspot. By creating an account or playing,
            you&rsquo;re agreeing to them. If you don&rsquo;t agree, that&rsquo;s fine &mdash; just
            don&rsquo;t use the service.
          </P>
          <P>
            One thing up front: this is a student project built at 42 {CAMPUS}, not a commercial
            product. Please treat it that way.
          </P>
        </>
      }
    >
      <Section title="Who can use it">
        <P>
          [FILL IN: minimum age or other eligibility, if any.] You need to be able to enter into an
          agreement, and we ask for one account per person.
        </P>
      </Section>

      <Section title="Your account">
        <P>
          You sign up with a username, an email address and a password &mdash; or you sign in with
          Google, in which case Google vouches for you and there&rsquo;s no password on our side.
        </P>
        <P>
          Use a real email address. We send a verification link to it, and it&rsquo;s the only way to
          get back in if you forget your password. Keeping your password to yourself is on you. If
          you think someone&rsquo;s using your account without your say-so, let us know.
        </P>
        <P>Whatever happens under your account is your responsibility.</P>
      </Section>

      <Section title="Fair play">
        <P>It&rsquo;s a chess site, so here&rsquo;s the obvious rule: don&rsquo;t cheat.</P>
        <List>
          <li>No engines or outside help during games against other people.</li>
          <li>Don&rsquo;t try to fake results, stats, or rankings.</li>
        </List>
        <P>
          Worth knowing how this actually works under the hood: in games between two human players,
          the server is the referee. It validates every move and is the only thing that writes down
          the result &mdash; your browser can&rsquo;t just claim a win. Games against the practice
          bot are a different matter: the engine runs on your machine, those games are deleted when
          they end, and they count toward nothing at all, so there&rsquo;s nothing to gain by
          cheating there.
        </P>
      </Section>

      <Section title="Be decent">
        <P>Don&rsquo;t use the service to harass, threaten, or abuse other people.</P>
        <P>The chat is private, one-to-one, and not moderated by anyone. Which means:</P>
        <List>
          <li>No harassment, threats, hate speech, or sexual content aimed at anyone.</li>
          <li>
            No spam, no flooding, no advertising, no links you wouldn&rsquo;t want to receive
            yourself.
          </li>
          <li>Don&rsquo;t share other people&rsquo;s personal information.</li>
          <li>
            If someone bothers you, block them &mdash; it&rsquo;s one click from the conversation,
            and it stops their messages reaching you.
          </li>
        </List>
        <P>Usernames can&rsquo;t impersonate someone else or contain offensive content.</P>
        <P>
          Beyond the chat: don&rsquo;t try to break, overload, or probe the service for weaknesses,
          and leave other users&rsquo; accounts and data alone.
        </P>
      </Section>

      <Section title="Content and ownership">
        <P>
          The code, the assets and the name are the work of the team that built the project, as part
          of the 42 curriculum. Using the service doesn&rsquo;t give you any rights over them.
        </P>
        <P>
          What you write or upload &mdash; your messages, your avatar, your username &mdash; stays
          yours. By putting it on the service you&rsquo;re giving us what we need to run the thing:
          storing it, and showing it to the people it&rsquo;s meant for. Nothing more; we won&rsquo;t
          use it for anything else.
        </P>
        <P>Don&rsquo;t upload anything you don&rsquo;t have the right to upload.</P>
      </Section>

      <Section title="No guarantees">
        <P>
          The service is provided &ldquo;as is.&rdquo; It might go down, lose data, or do something
          unexpected &mdash; it&rsquo;s under active development, and the database may be wiped
          entirely between versions. We don&rsquo;t promise it&rsquo;ll always be up or bug-free,
          and as far as the law allows, we&rsquo;re not on the hook for losses that come from using
          it.
        </P>
      </Section>

      <Section title="Suspending or closing accounts">
        <P>We can suspend or remove an account that breaks these rules.</P>
      </Section>

      <Section title="Changes to these terms">
        <P>
          We&rsquo;ll update these as the project moves along. If you keep using the service after a
          change, that counts as accepting the new version.
        </P>
      </Section>

      <Section title="Governing law">
        <P>[FILL IN: governing law and jurisdiction &mdash; likely French law.]</P>
      </Section>

      <Section title="Contact">
        <P>{CONTACT_EMAIL}</P>
      </Section>
    </LegalLayout>
  );
}
