import { Link } from 'react-router-dom';
import { BUSINESS } from './business';
import { LegalLayout } from './LegalLayout';

export function RefundsPage() {
  return (
    <LegalLayout title="Refunds & credit">
      <p>
        This page says when money paid to Overseer can be refunded and how prepaid text credit works. It goes with our{' '}
        <Link to="/terms">Terms of Service</Link>.
      </p>

      <h2>Plan fees</h2>
      <ul>
        <li>You can cancel a plan at any time. It stays active until the end of the period you paid for.</li>
        <li>We do not refund the unused part of a period that has already started.</li>
        <li>
          We will refund you if you were charged twice, charged the wrong amount, or charged for a period in which we could not provide the
          service.
        </li>
      </ul>

      <h2>Prepaid text credit</h2>
      <ul>
        <li>Credit is counted in text message parts. A long message uses more than one part.</li>
        <li>Your plan&apos;s monthly texts are used first. Credit is used only after them.</li>
        <li>Texts that could not be delivered do not cost credit. The credit used for them is added back to your balance automatically.</li>
        <li>Credit that has been used to send texts cannot be refunded.</li>
        <li>
          If you change your mind about a purchase of credit, ask within 14 days and as long as none of that purchase has been used, and we
          will refund it.
        </li>
        <li>Credit does not expire while your account is active. It cannot be withdrawn as cash or moved to another church.</li>
      </ul>

      <h2>How to ask for a refund</h2>
      <ol>
        <li>
          Email <a href={`mailto:${BUSINESS.supportEmail}`}>{BUSINESS.supportEmail}</a> with your church name, the date and amount, and the
          payment reference if you have it.
        </li>
        <li>We reply within 3 working days.</li>
        <li>
          An approved refund goes back to the way you paid. Banks and mobile money operators can take up to 7 working days to show it.
        </li>
      </ol>

      <h2>Payment problems</h2>
      <p>
        If you were charged and your plan or credit did not change, email us with the payment reference before disputing it with your bank
        or mobile money provider. We can usually fix it the same day.
      </p>

      <p>
        Contact: <a href={`mailto:${BUSINESS.supportEmail}`}>{BUSINESS.supportEmail}</a> ({BUSINESS.location}).
      </p>
    </LegalLayout>
  );
}
