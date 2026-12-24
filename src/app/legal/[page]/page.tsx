import { notFound } from "next/navigation";
import { Header } from "@/components/header";
import { Notice } from "@/components/ui/field";
import { LEGAL_VERSIONS } from "@/lib/legal";
import { getActor } from "@/server/auth/session";

type Page = { title: string; version?: string; sections: [string, string][] };

// Working drafts from the System Documentation. Raise the version in src/lib/legal.ts when the text changes.
const PAGES: Record<string, Page> = {
  terms: {
    title: "Terms of use", version: LEGAL_VERSIONS.TERMS,
    sections: [
      ["What Vhudzulo is", "Vhudzulo is a website where people advertise and find property in South Africa. It is an advertising platform. It is not an estate agent, conveyancer or credit provider, and it does not take part in negotiations or agreements between users."],
      ["What we do not check", "We review listings before they are published, but we do not guarantee ownership, title deeds, property condition or the safety of an area. Each trust label says exactly what was checked and nothing more."],
      ["Payments", "Vhudzulo does not handle deposits, rent or purchase payments. Never pay anyone before you have viewed a property and confirmed who owns it."],
      ["Your account", "Give accurate details, keep your password private and use one account. We may suspend accounts that mislead people, copy other people's content or break the community rules."],
      ["Your listings", "Advertise only property you own or are authorised to advertise, using photos you have permission to use."],
    ],
  },
  privacy: {
    title: "Privacy notice", version: LEGAL_VERSIONS.PRIVACY,
    sections: [
      ["What we collect", "Your name, email address, optional phone number, your choices, and what you do on Vhudzulo, such as saved homes, enquiries and viewings. We do not ask for identity numbers."],
      ["Why we collect it", "To run your account, connect you with property providers, keep the site safe and meet legal duties. Marketing emails are sent only if you choose them."],
      ["Who sees it", "A provider sees your name and message when you contact them. Email addresses, phone numbers and exact property addresses are not shown publicly unless a provider chooses to show an address. Staff access to private data is recorded."],
      ["How long we keep it", "While your account is open, and afterwards only as long as the law requires. The exact periods will be confirmed before public launch."],
      ["Your rights", "Under POPIA you may ask for a copy, a correction or the deletion of your information. The Information Officer's contact details will be added here before public launch."],
    ],
  },
  "provider-terms": {
    title: "Provider terms", version: LEGAL_VERSIONS.PROVIDER_TERMS,
    sections: [
      ["Who may advertise", "You own the property, or you have the owner's written permission to advertise it. Agencies and agents must hold current Fidelity Fund Certificates and enter true certificate details."],
      ["Accurate listings", "The price, location, features and photos must be true and current. Use only photos you have permission to use. Update or withdraw a listing when it is no longer available."],
      ["Review", "A moderator reviews each listing before it is published. Changing the price, location, photos or category of a published listing sends it back for review, and it is not public until it is approved again."],
      ["Replying to people", "Answer enquiries honestly and use people's details only to answer them. Never ask for a deposit before a viewing."],
      ["Your responsibility", "You remain responsible for your listing and for any agreement you make. Vhudzulo is an advertising platform and takes no part in negotiations or payments."],
    ],
  },
  "community-rules": {
    title: "Community rules",
    sections: [
      ["Be honest", "Write about what you experienced yourself, and say when you have a connection to a property or agency."],
      ["Respect people", "No insults, threats, discrimination or private information about other people."],
      ["Keep it useful", "No spam, advertising in discussions or copied content."],
      ["If something is wrong", "Reported content is reviewed by a moderator, who records a reason for every decision. You may appeal, and a different moderator will look at it."],
    ],
  },
};

export async function generateMetadata({ params }: PageProps<"/legal/[page]">) {
  return { title: PAGES[(await params).page]?.title };
}

export default async function LegalPage({ params }: PageProps<"/legal/[page]">) {
  const { page: key } = await params;
  const page = Object.hasOwn(PAGES, key) ? PAGES[key] : undefined;
  if (!page) notFound();
  return (
    <>
      <Header actor={await getActor()} />
      <main id="main" className="mx-auto max-w-2xl px-5 py-8">
        <h1 className="text-4xl">{page.title}</h1>
        {page.version && <p className="mt-2 text-mute">Version {page.version}</p>}
        <div className="mt-6"><Notice><strong>Draft.</strong> An attorney has not reviewed this text yet.</Notice></div>
        {page.sections.map(([heading, text]) => (
          <section key={heading} className="mt-8"><h2 className="text-xl">{heading}</h2><p className="mt-2 leading-7">{text}</p></section>
        ))}
      </main>
    </>
  );
}
