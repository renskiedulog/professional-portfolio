import BlurFade from "@/app/UI/animation-wrappers/fade";
import BackButton from "@/app/UI/global-components/back-button";
import Container from "@/app/UI/global-components/container";
import Heading from "@/app/UI/global-components/heading";
import LeftSection from "@/app/UI/left/LeftSection";
import Skills from "@/app/UI/content/skills";
import Education from "@/app/UI/content/education";
import Link from "next/link";
import {
  pageMetadata,
  PERSON_ID,
  SAME_AS,
  SHORT_BIO,
  SITE_URL,
} from "@/lib/site";

export const metadata = pageMetadata({
  title: "About Renato Dulog",
  description: SHORT_BIO,
  path: "/about",
});

const AboutPage = () => {
  return (
    <Container className="!py-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ProfilePage",
            url: `${SITE_URL}/about`,
            name: "About Renato Dulog",
            mainEntity: { "@id": PERSON_ID },
          }),
        }}
      />
      <BlurFade>
        <div className="flex flex-col md:flex-row sm:pt-0 pt-5">
          {/* Identity's h1 is the page h1, so sections below start at h2 */}
          <LeftSection />
          <main className="px-3 sm:px-5 space-y-8 w-full pb-16 pt-0 sm:pt-5">
            <BackButton href="/" />
            <section id="who-is-renato-dulog" className="space-y-3 max-w-xl">
              <Heading>Who is Renato Dulog?</Heading>
              {/* First sentence is the direct answer search engines quote */}
              <p>{SHORT_BIO}</p>
              <p>
                Renato discovered programming in late 2022. A scholarship from{" "}
                <a
                  href="https://www.passerellesnumeriques.org/"
                  className="underline"
                  target="_blank"
                >
                  Passerelles Numériques Philippines
                </a>{" "}
                took him to the{" "}
                <a href="https://usc.edu.ph/" className="underline" target="_blank">
                  University of San Carlos
                </a>
                , where he earned a Certificate in Computer Technology. He
                joined{" "}
                <a href="https://webriq.com" className="underline" target="_blank">
                  WebriQ
                </a>{" "}
                as a frontend intern in 2024, building CMS-driven websites with
                Sanity and Next.js, and became a full-stack developer there in
                2025.
              </p>
            </section>
            <Skills />
            <Education />
            <section id="find-me-online" className="space-y-3 max-w-xl">
              <Heading>Find Me Online</Heading>
              <ul className="list-disc pl-5 space-y-1">
                {SAME_AS.map((url) => (
                  <li key={url}>
                    <a href={url} className="underline" target="_blank" rel="me">
                      {url.replace(/^https:\/\/(www\.)?/, "")}
                    </a>
                  </li>
                ))}
              </ul>
              <p>
                See my <Link href="/works" className="underline">projects</Link>
                , <Link href="/blog" className="underline">blog</Link>, or{" "}
                <Link href="/services" className="underline">services</Link>.
              </p>
            </section>
          </main>
        </div>
      </BlurFade>
    </Container>
  );
};

export default AboutPage;
