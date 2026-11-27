
import Link from "next/link";
import {
  ArrowRight,
  MessageCircle,
  Users,
  ShieldCheck,
  Sparkles,
  MoveUpRight,
} from "lucide-react";

// Copyright year as a build-time constant to avoid unstable Date during prerendering.
// Updated annually at build time.
const COPYRIGHT_YEAR = new Date().getFullYear();

const features = [
  {
    icon: Users,
    title: "Discover people",
    description:
      "Find interesting people and build meaningful friendships.",
  },
  {
    icon: MessageCircle,
    title: "Private conversations",
    description:
      "Enjoy simple, personal one-to-one conversations.",
  },
  {
    icon: ShieldCheck,
    title: "Your space, your control",
    description:
      "Manage your profile, privacy and connections in one place.",
  },
];

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080d18] text-slate-100">
      {/* Background decoration */}
      <div className="pointer-events-none absolute -top-64 left-1/2 h-[500px] w-[700px] -translate-x-1/2 rounded-full bg-blue-600/[0.09] blur-[140px]" />

      {/* Navigation */}
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-400/20 bg-blue-500/10 text-blue-400">
            <MessageCircle size={21} />
          </div>
          <span className="text-xl font-bold tracking-tight">
            dostiyaari<span className="text-blue-400">.</span>
          </span>
        </Link>

        <nav className="flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:text-white"
          >
            Sign in
          </Link>

          <Link
            href="/signup"
            className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            Get started
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="relative z-10 mx-auto flex max-w-7xl flex-col items-center px-6 pb-24 pt-24 text-center lg:px-10 lg:pt-32">
        <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-slate-700/70 bg-slate-900/70 px-4 py-2 text-sm text-slate-300">
          <Sparkles size={15} className="text-blue-400" />
          A better way to connect
        </div>

        <h1 className="max-w-4xl text-5xl font-bold leading-[1.12] tracking-tight sm:text-6xl lg:text-7xl">
          Real people.
          <br />
          <span className="bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">
            Meaningful connections.
          </span>
        </h1>

        <p className="mt-7 max-w-2xl text-base leading-8 text-slate-400 sm:text-lg">
          Discover new people, build genuine friendships and
          enjoy conversations that bring people closer.
          Your next meaningful connection starts here.
        </p>

        <div className="mt-10 flex w-full flex-col justify-center gap-4 sm:w-auto sm:flex-row">
          <Link
            href="/signup"
            className="group flex items-center justify-center gap-3 rounded-xl bg-blue-600 px-7 py-4 text-sm font-semibold text-white shadow-lg shadow-blue-950/40 transition hover:-translate-y-0.5 hover:bg-blue-500"
          >
            Create your account
            <ArrowRight
              size={18}
              className="transition-transform group-hover:translate-x-1"
            />
          </Link>

          <Link
            href="/login"
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/60 px-7 py-4 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
          >
            I already have an account
            <MoveUpRight size={16} />
          </Link>
        </div>

        {/* Features */}
        <div className="mt-28 grid w-full max-w-5xl grid-cols-1 gap-5 text-left md:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;

            return (
              <div
                key={feature.title}
                className="rounded-2xl border border-slate-800 bg-slate-900/50 p-7 transition hover:border-slate-700 hover:bg-slate-900"
              >
                <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl border border-blue-400/20 bg-blue-500/10 text-blue-400">
                  <Icon size={21} />
                </div>

                <h2 className="text-lg font-semibold text-slate-100">
                  {feature.title}
                </h2>

                <p className="mt-3 text-sm leading-7 text-slate-400">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-800/80">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 py-7 text-sm text-slate-500 sm:flex-row lg:px-10">
          <p>
            © {COPYRIGHT_YEAR} Dostiyaari. All rights reserved.
          </p>
          <p>Built for meaningful connections.</p>
        </div>
      </footer>
    </main>
  );
}
