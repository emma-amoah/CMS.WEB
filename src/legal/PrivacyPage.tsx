import { BUSINESS } from './business';
import { LegalLayout } from './LegalLayout';

export function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy">
      <p>
        This explains what information Overseer keeps, why, who else sees it, and the choices you have. We follow Ghana&apos;s Data
        Protection Act, 2012 (Act 843).
      </p>

      <h2>1. Who is responsible for the information</h2>
      <ul>
        <li>
          <strong>Your church</strong> decides what member information to keep and why. For the members, households, attendance, giving and
          message records a church enters, the church is responsible for that information and {BUSINESS.operator} handles it on the
          church&apos;s behalf.
        </li>
        <li>
          <strong>We</strong> are responsible for the information we need to run accounts and billing: the names, emails, phone numbers and
          sign-in details of the people who use Overseer, and records of payments to us.
        </li>
      </ul>
      <p>
        If you are a church member and want to see or correct your information, please ask your church first. We will help the church deal
        with your request.
      </p>

      <h2>2. What we keep</h2>
      <ul>
        <li>
          <strong>Accounts:</strong> name, email, phone number, role, and a scrambled (hashed) form of your password. We cannot read your
          password.
        </li>
        <li>
          <strong>Church records entered by the church:</strong> member and household details, attendance, ministries and groups, giving
          records, announcements, and the text messages it sends and who they went to.
        </li>
        <li>
          <strong>Pastors&apos; notes:</strong> private to the pastor who wrote them. Other users, including administrators, cannot read
          them.
        </li>
        <li>
          <strong>Security and activity records:</strong> what happened and when (for example a sign-in, a failed sign-in, or an error), so
          we can keep the service safe and fix problems. These records do not store the contents of what you typed, and they are kept for a
          limited time.
        </li>
        <li>
          <strong>Payments:</strong> the amount, date and reference of a payment. Card and mobile money details are handled by our payment
          partner, not by us.
        </li>
        <li>
          <strong>On your device:</strong> a sign-in token so you stay signed in, your theme choice, and, only if you turn on notifications,
          a push address for your browser or phone.
        </li>
      </ul>

      <h2>3. Why we use it</h2>
      <p>
        To run Overseer for your church; to sign people in and keep accounts secure; to send the texts, announcements and notifications your
        church asks for; to bill for plans and credit; to give support; and to meet legal duties. We do not sell personal information and we
        do not show advertising.
      </p>

      <h2>4. Who else handles it</h2>
      <p>We use trusted service providers to run Overseer. They may only use the information to provide their service to us:</p>
      <ul>
        <li>cloud hosting and database services (Microsoft Azure) and web delivery (Cloudflare);</li>
        <li>an SMS provider, which receives the phone numbers and message text of the texts your church sends;</li>
        <li>our payment partner (Paystack), when you pay us online;</li>
        <li>browser and phone push services, only if you turn on notifications.</li>
      </ul>
      <p>We may also share information when the law requires it, or to protect people from harm.</p>

      <h2>5. Where it is kept</h2>
      <p>
        Information is kept on cloud servers that may be outside Ghana. We use providers with strong security, and we require them to
        protect it.
      </p>

      <h2>6. How we protect it</h2>
      <ul>
        <li>Traffic between your device and Overseer is encrypted (HTTPS).</li>
        <li>Each church&apos;s information is kept separate from every other church&apos;s.</li>
        <li>What each person can see depends on their role, and sensitive actions are recorded.</li>
        <li>Passwords are hashed, and sign-in is protected against repeated guessing.</li>
      </ul>
      <p>
        No system is perfectly secure. If something happens that puts your information at risk, we will tell the people affected and the
        Data Protection Commission as the law requires.
      </p>

      <h2>7. How long we keep it</h2>
      <p>
        We keep a church&apos;s information while its account is active. After an account ends we keep it for 30 days so the church can ask
        for a copy, and then delete it, except where the law requires us to keep something (such as payment records). Copies in backups
        disappear as the backups expire.
      </p>

      <h2>8. Your rights</h2>
      <p>
        You can ask to see the information held about you, to correct it, to have it deleted, or to object to how it is used. Write to{' '}
        <a href={`mailto:${BUSINESS.supportEmail}`}>{BUSINESS.supportEmail}</a> and we will reply within 30 days. You may also complain to
        the Data Protection Commission of Ghana.
      </p>

      <h2>9. Children</h2>
      <p>
        A church may keep records of children who attend. The church is responsible for getting a parent or guardian&apos;s permission and
        for using these records only for church purposes.
      </p>

      <h2>10. Changes and contact</h2>
      <p>
        If we change this policy we will show the new date above and tell you about important changes. Questions:{' '}
        <a href={`mailto:${BUSINESS.supportEmail}`}>{BUSINESS.supportEmail}</a> ({BUSINESS.location}).
      </p>
    </LegalLayout>
  );
}
