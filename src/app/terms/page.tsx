import { Metadata } from 'next';
import { SITE_CONFIG } from '@/lib/seo/metadata';

export const metadata: Metadata = {
  title: 'Terms of Service - DevSwiftTools',
  description:
    'Terms of Service for DevSwiftTools. Understand your rights and responsibilities when using our free developer tools.',
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: `${SITE_CONFIG.url}/terms`,
  },
};

export default function TermsPage() {
  return (
    <main className="container mx-auto px-4 py-16 max-w-4xl">
      <header className="mb-12">
        <h1 className="text-4xl font-extrabold mb-4 text-gray-900 dark:text-gray-100">
          Terms of Service
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Last Updated: December 2024
        </p>
      </header>

      <article className="prose dark:prose-invert max-w-none">
        <section>
          <h2>1. Acceptance of Terms</h2>
          <p>
            By accessing and using DevSwiftTools ("the Service"), you accept
            and agree to be bound by the terms and provisions of this
            agreement.
          </p>
        </section>

        <section>
          <h2>2. Description of Service</h2>
          <p>
            DevSwiftTools provides free, browser-based developer utilities
            including:
          </p>
          <ul>
            <li>Data formatters (JSON, XML, YAML)</li>
            <li>Diff checker</li>
            <li>Base64 and URL encoder/decoder</li>
            <li>Mock data generator</li>
            <li>JSON to SQL converter</li>
            <li>ATS resume builder</li>
          </ul>
          <p>
            All tools operate client-side in your browser with no backend
            processing.
          </p>
        </section>

        <section>
          <h2>3. Use License</h2>
          <h3>Permission is granted to:</h3>
          <ul>
            <li>Use the Service for personal or commercial purposes</li>
            <li>Process unlimited data through our tools</li>
            <li>Access the Service from any device or browser</li>
          </ul>

          <h3>You must NOT:</h3>
          <ul>
            <li>
              Modify or copy the Service's code without permission
            </li>
            <li>
              Attempt to decompile or reverse engineer any software
            </li>
            <li>
              Remove any copyright or proprietary notations
            </li>
            <li>
              Use the Service in any way that violates applicable laws
            </li>
            <li>
              Attempt to gain unauthorized access to any portion of the
              Service
            </li>
            <li>
              Use the Service to transmit malware or malicious code
            </li>
          </ul>
        </section>

        <section>
          <h2>4. Service Availability</h2>
          <p>We strive to provide 99.9% uptime, but we:</p>
          <ul>
            <li>
              Do not guarantee the Service will be uninterrupted or error-free
            </li>
            <li>
              Reserve the right to modify or discontinue features with or
              without notice
            </li>
            <li>
              May perform maintenance that temporarily affects availability
            </li>
          </ul>
        </section>

        <section>
          <h2>5. User Responsibilities</h2>
          <p>You are responsible for:</p>
          <ul>
            <li>
              Ensuring your use of the Service complies with applicable laws
            </li>
            <li>
              The security of your own data and device
            </li>
            <li>
              Any data you input into our tools
            </li>
            <li>
              Backing up important data before processing
            </li>
          </ul>
        </section>

        <section>
          <h2>6. Privacy and Data Processing</h2>
          <p>
            As detailed in our Privacy Policy:
          </p>
          <ul>
            <li>
              All data processing happens in your browser
            </li>
            <li>
              We do not collect, store, or transmit your data
            </li>
            <li>
              We are not responsible for data you choose to save locally
            </li>
          </ul>
        </section>

        <section>
          <h2>7. Intellectual Property</h2>
          <p>
            The Service and its original content, features, and functionality
            are owned by DevSwiftTools and are protected by international
            copyright, trademark, and other intellectual property laws.
          </p>
          <p>
            You retain all rights to any data you input into our tools.
          </p>
        </section>

        <section>
          <h2>8. Disclaimer of Warranties</h2>
          <p className="font-semibold">
            THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT ANY
            WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED.
          </p>
          <p>We do not warrant that:</p>
          <ul>
            <li>The Service will meet your specific requirements</li>
            <li>
              The Service will be uninterrupted, timely, secure, or error-free
            </li>
            <li>
              The results obtained from using the Service will be accurate or
              reliable
            </li>
            <li>
              Any errors in the Service will be corrected
            </li>
          </ul>
        </section>

        <section>
          <h2>9. Limitation of Liability</h2>
          <p className="font-semibold">
            IN NO EVENT SHALL DEVSWIFTTOOLS BE LIABLE FOR ANY INDIRECT,
            INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING
            BUT NOT LIMITED TO:
          </p>
          <ul>
            <li>Loss of profits</li>
            <li>Loss of data</li>
            <li>Loss of use</li>
            <li>Business interruption</li>
          </ul>
          <p>
            ARISING OUT OF OR IN CONNECTION WITH YOUR USE OR INABILITY TO USE
            THE SERVICE.
          </p>
        </section>

        <section>
          <h2>10. Indemnification</h2>
          <p>
            You agree to indemnify, defend, and hold harmless DevSwiftTools
            and its affiliates from any claims, damages, losses, liabilities,
            and expenses (including legal fees) arising from:
          </p>
          <ul>
            <li>Your use of the Service</li>
            <li>Your violation of these Terms</li>
            <li>Your violation of any rights of another party</li>
          </ul>
        </section>

        <section>
          <h2>11. Third-Party Links</h2>
          <p>
            The Service may contain links to third-party websites. We have no
            control over and assume no responsibility for the content, privacy
            policies, or practices of any third-party sites.
          </p>
        </section>

        <section>
          <h2>12. Modifications to Terms</h2>
          <p>
            We reserve the right to modify these Terms at any time. We will
            notify users of material changes by:
          </p>
          <ul>
            <li>Updating the "Last Updated" date</li>
            <li>Posting a notice on the website</li>
          </ul>
          <p>
            Continued use of the Service after changes constitutes acceptance
            of the modified Terms.
          </p>
        </section>

        <section>
          <h2>13. Governing Law</h2>
          <p>
            These Terms shall be governed by and construed in accordance with
            applicable laws, without regard to conflict of law principles.
          </p>
        </section>

        <section>
          <h2>14. Severability</h2>
          <p>
            If any provision of these Terms is found to be unenforceable or
            invalid, that provision will be limited or eliminated to the
            minimum extent necessary, and the remaining provisions will remain
            in full force and effect.
          </p>
        </section>

        <section>
          <h2>15. Entire Agreement</h2>
          <p>
            These Terms, together with our Privacy Policy, constitute the
            entire agreement between you and DevSwiftTools regarding the
            Service.
          </p>
        </section>

        <section>
          <h2>16. Contact Information</h2>
          <p>
            For questions about these Terms, please contact us at:
          </p>
          <p>
            <strong>Email:</strong>{' '}
            <a href="mailto:legal@devswifttools.com">
              legal@devswifttools.com
            </a>
          </p>
        </section>

        <section className="bg-indigo-50 dark:bg-gray-800 p-8 rounded-xl mt-12">
          <h2>Summary</h2>
          <p className="text-lg">
            <strong>In simple terms:</strong>
          </p>
          <ul className="text-lg">
            <li>
              ✅ Use our tools freely for personal or commercial purposes
            </li>
            <li>
              ✅ Your data is yours and stays in your browser
            </li>
            <li>
              ✅ We provide the Service "as is" without warranties
            </li>
            <li>
              ✅ We're not liable for any damages from using the Service
            </li>
            <li>
              ✅ Be respectful and don't abuse the Service
            </li>
          </ul>
        </section>
      </article>
    </main>
  );
}
