import { Link } from 'react-router-dom';
import { BUSINESS } from './business';
import { LegalLayout } from './LegalLayout';

export function TermsPage() {
  return (
    <LegalLayout title="Terms of Service">
      <p>
        These terms are an agreement between your church (&quot;you&quot;) and {BUSINESS.operator} (&quot;we&quot;, &quot;us&quot;), who run
        Overseer, a church management service. By creating an account or using Overseer you accept these terms. If you do this for a church,
        you confirm that you may accept them on the church&apos;s behalf.
      </p>

      <h2>1. What Overseer is</h2>
      <p>
        Overseer is a web service that helps a church keep its member records, attendance, ministries and giving records, send text messages
        and announcements, and manage who on its team can see what. Which features you get depends on your plan.
      </p>

      <h2>2. Accounts and who is responsible</h2>
      <ul>
        <li>Each church has its own separate space. The church&apos;s administrator decides who gets an account and what they can do.</li>
        <li>
          You are responsible for what people on your team do with their accounts, and for keeping passwords private. Tell us at once if you
          think an account was misused.
        </li>
        <li>Pastors&apos; private notes can be read only by the pastor who wrote them. Administrators cannot read them.</li>
        <li>Please keep the information you enter accurate and up to date.</li>
      </ul>

      <h2>3. Using Overseer properly</h2>
      <p>You agree not to:</p>
      <ul>
        <li>break the law, or use Overseer to harass, threaten or cheat anyone;</li>
        <li>send text messages to people who would not expect them from your church, or send spam, scams or advertising for others;</li>
        <li>try to see another church&apos;s data, break security, or overload the service;</li>
        <li>copy, resell or hand Overseer to another organisation without our written agreement.</li>
      </ul>
      <p>We may suspend an account that breaks these rules, after warning you where that is reasonable.</p>

      <h2>4. Plans, fees and billing</h2>
      <p>
        Plans, what they include and their prices are shown to you when you sign up or change plan. A new church may get a free trial; when
        it ends, a paid plan is needed to keep using the service normally. We will tell you before a price changes, and the change applies
        from your next billing period. See the <Link to="/refunds">Refunds &amp; credit</Link> page for refunds.
      </p>

      <h2>5. Text messages and prepaid text credit</h2>
      <ul>
        <li>
          Text messages are sent through telecom networks and an SMS provider. We cannot promise that every message is delivered or
          delivered on time.
        </li>
        <li>
          A long message counts as more than one text message part. Messages with emoji or special characters are split into shorter parts.
        </li>
        <li>
          Your plan may include a number of texts each month. Prepaid text credit, where available, is used only after those are used up.
        </li>
        <li>Texts that could not be delivered do not use credit; credit used for them is given back to your account.</li>
        <li>
          Credit can only be spent on text messages in Overseer. It has no cash value, cannot be withdrawn or transferred to another church,
          and does not earn interest.
        </li>
        <li>Your church needs an approved sender ID to send under its own name. Until then, messages go out under our shared sender.</li>
      </ul>

      <h2>6. Payments</h2>
      <p>
        Online payments are handled by our payment partner. We do not see or store your card number or mobile money PIN. We keep a record of
        what you paid, when, and the payment reference.
      </p>

      <h2>7. Your data</h2>
      <ul>
        <li>
          The information your church puts into Overseer belongs to your church. We use it only to run the service for you, as set out in
          our <Link to="/privacy">Privacy Policy</Link>.
        </li>
        <li>
          You are responsible for having the right to keep and use your members&apos; information, including permission from members (and
          from parents for children) where it is needed.
        </li>
        <li>You can ask us for a copy of your data at any time, and for it to be deleted when you stop using Overseer.</li>
      </ul>

      <h2>8. Availability and changes</h2>
      <p>
        We work to keep Overseer running, but we do not promise it will always be available or free of mistakes. We may need to pause it for
        maintenance. We may improve, change or remove features, and we will give notice of any change that would seriously affect you.
      </p>

      <h2>9. Ending your use</h2>
      <p>
        You can stop at any time. Your access continues to the end of the period you have paid for. If you do not pay, or you break these
        terms, we may suspend or end your account. After an account ends we keep your data for 30 days so you can ask for a copy, and then
        delete it, unless the law requires us to keep something.
      </p>

      <h2>10. Our responsibility</h2>
      <p>
        Overseer is provided &quot;as is&quot;. We are not responsible for loss that we could not reasonably have foreseen, for lost income
        or savings, or for problems caused by networks, providers or events outside our control. Our total responsibility to you for any
        claim is limited to the fees you paid us in the 12 months before it. Nothing in these terms limits responsibility that the law does
        not allow us to limit.
      </p>

      <h2>11. Changes to these terms</h2>
      <p>
        We may update these terms. We will show the new date at the top and tell you about important changes. If you keep using Overseer
        after a change, you accept the new terms.
      </p>

      <h2>12. Transfer to a successor business</h2>
      <p>
        We may transfer this agreement, and the running of Overseer, to a company or other business that takes over the service, including a
        company that we set up. We will tell you before the transfer happens and who the new provider is. These terms and the Privacy Policy
        will continue to apply, and your data stays your church&apos;s. If you do not want to continue with the new provider, you may stop
        using Overseer and ask for a copy of your data, and for it to be deleted.
      </p>

      <h2>13. Law and contact</h2>
      <p>
        These terms are governed by the laws of Ghana. Questions or complaints:{' '}
        <a href={`mailto:${BUSINESS.supportEmail}`}>{BUSINESS.supportEmail}</a> ({BUSINESS.location}).
      </p>
    </LegalLayout>
  );
}
