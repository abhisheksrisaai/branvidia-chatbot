import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  ShieldCheck,
  Palette,
  Globe2,
  Workflow,
  MessageSquare,
  ScanLine,
  Lightbulb,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { ChatWidget } from "@/features/chat/widget";
import { company, services } from "@/content/company";
const serviceIcons = { brand: Palette, web: Globe2, ai: Workflow };
export default function Home() {
  return (
    <>
      <header className="site-header container">
        <Brand />
        <nav aria-label="Main navigation">
          <a href="#expertise">Our expertise</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <Link className="button outline header-cta" href="/workspace">
          Meet your assistant <ArrowUpRight size={16} />
        </Link>
      </header>
      <main id="main">
        <section className="hero container">
          <div className="hero-copy">
            <p className="eyebrow">
              <span /> A LITTLE CLARITY GOES A LONG WAY
            </p>
            <h1>
              Big possibilities.
              <br />
              One conversation
              <br />
              <span>to get started.</span>
            </h1>
            <p className="hero-description">
              Every business has a story. Let’s understand yours, explore your
              online presence, and find a thoughtful way forward.
            </p>
            <div className="hero-actions">
              <Link href="/workspace" className="button primary">
                Explore your business <ArrowUpRight size={19} />
              </Link>
              <a href="#how-it-works" className="text-link">
                See how it works <ArrowRight size={17} />
              </a>
            </div>
            <p className="privacy-line">
              <ShieldCheck size={17} /> Your business. Your choices. Connect
              only when you’re ready.
            </p>
          </div>
          <div className="hero-art">
            <div className="art-caption">
              <span className="small-symbol">
                <Sparkles size={17} />
              </span>{" "}
              A fresh perspective starts here
            </div>
            <Image
              src="/visuals/conversation.png"
              alt="Interlocking violet glass and ceramic speech sculptures, representing conversation and clarity"
              width={1536}
              height={1024}
              priority
              sizes="(max-width: 760px) 100vw, 50vw"
            />
            <div className="art-note">
              <span className="note-line" />
              <div>
                <strong>From conversation to clarity</strong>
                <span>Understand. Discover. Move forward.</span>
              </div>
              <ArrowUpRight size={21} />
            </div>
            <span className="art-index">01 / THE START OF SOMETHING</span>
          </div>
        </section>
        <section className="intro-strip container">
          <p>
            A partner for your
            <br />
            <strong>next chapter.</strong>
          </p>
          <p>
            Creative thinking meets practical technology.
            <br />
            Built around what your business needs.
          </p>
          <a href="#expertise" aria-label="Explore our expertise">
            <ArrowRight size={25} />
          </a>
        </section>
        <section className="section container" id="expertise">
          <div className="section-heading">
            <div>
              <p className="eyebrow">BUILT AROUND YOUR BUSINESS</p>
              <h2>Good ideas. Meaningful impact.</h2>
            </div>
            <p>
              From your first impression to your everyday operations,
              <br className="desktop-break" /> bring your next opportunity into
              focus.
            </p>
          </div>
          <div className="services">
            {services.map((service, index) => {
              const Icon = serviceIcons[service.icon];
              return (
                <article key={service.title} className="service-card">
                  <div className="service-top">
                    <Icon size={25} />
                    <span>0{index + 1}</span>
                  </div>
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>
                </article>
              );
            })}
          </div>
        </section>
        <section id="how-it-works" className="process-section">
          <div className="container">
            <div className="section-heading">
              <div>
                <p className="eyebrow">A SIMPLE WAY FORWARD</p>
                <h2>
                  Start with your story.
                  <br />
                  Build on what you learn.
                </h2>
              </div>
              <Link className="text-link" href="/workspace">
                Explore the assistant <ArrowUpRight size={18} />
              </Link>
            </div>
            <ol className="steps">
              {[
                {
                  icon: MessageSquare,
                  title: "Tell us about your business",
                  text: "A conversation about what you do, who you serve, and where you want to go.",
                },
                {
                  icon: ScanLine,
                  title: "Connect on your terms",
                  text: "Optionally connect a Google Business Profile you manage to review your public presence.",
                },
                {
                  icon: Lightbulb,
                  title: "Find your next steps",
                  text: "AI analysis brings profile, review, and photo insights into one evidence-linked report.",
                },
              ].map(({ icon: Icon, title, text }, i) => (
                <li key={title}>
                  <span className="step-number">0{i + 1}</span>
                  <Icon size={24} />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
            <p className="availability-note">
              Start with a conversation. Connecting Google is optional.
              Start a conversation, confirm your business details, then choose a Google or clearly labelled demo profile to analyze.
            </p>
          </div>
        </section>
      </main>
      <footer className="site-footer container">
        <Brand />
        <p>{company.tagline}</p>
        <a href={company.url} target="_blank" rel="noreferrer">
          Visit Branvidia <ArrowUpRight size={15} />
        </a>
      </footer>
      <ChatWidget />
    </>
  );
}
