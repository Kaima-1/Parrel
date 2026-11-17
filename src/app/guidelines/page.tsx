import Link from "next/link";

export const metadata = { title: "Community guidelines | Parrel" };

// Draft text written from a plain template. Have a lawyer review it before launch.
export default function Page() {
  return (
    <main className="min-h-screen bg-white dark:bg-black text-gray-900 dark:text-gray-100">
      <div className="max-w-2xl mx-auto px-5 py-10 space-y-6">
        <Link href="/" className="text-sm font-semibold text-blue-500">Back to Parrel</Link>
        <h1 className="text-3xl font-black">Community guidelines</h1>
        <p className="text-xs text-gray-500">Draft version. Last updated November 2026.</p>
        <section><h2 className="text-lg font-bold mb-1">Be respectful</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">No harassment, hate, threats, or bullying. Disagree without attacking people.</p></section>
        <section><h2 className="text-lg font-bold mb-1">Be honest</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">No scams, fake listings, fake reviews, or pretending to be someone else.</p></section>
        <section><h2 className="text-lg font-bold mb-1">Keep it safe</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">No illegal items, counterfeit goods sold as genuine, adult content, or content that exploits or endangers others.</p></section>
        <section><h2 className="text-lg font-bold mb-1">Use reports</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">If you see something that breaks these rules, use the Report option. Our team reviews every report and may remove content, warn, suspend, or ban accounts.</p></section>
      </div>
    </main>
  );
}
