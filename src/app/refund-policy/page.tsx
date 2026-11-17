import Link from "next/link";

export const metadata = { title: "Refund policy | Parrel" };

// Draft text written from a plain template. Have a lawyer review it before launch.
export default function Page() {
  return (
    <main className="min-h-screen bg-white dark:bg-black text-gray-900 dark:text-gray-100">
      <div className="max-w-2xl mx-auto px-5 py-10 space-y-6">
        <Link href="/" className="text-sm font-semibold text-blue-500">Back to Parrel</Link>
        <h1 className="text-3xl font-black">Refund policy</h1>
        <p className="text-xs text-gray-500">Draft version. Last updated November 2026.</p>
        <section><h2 className="text-lg font-bold mb-1">Before shipping</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">You can cancel a paid order before the seller packs it and you will be refunded in full.</p></section>
        <section><h2 className="text-lg font-bold mb-1">After shipping</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">If your order does not arrive, is damaged, or is not as described, open a dispute from the order page within 7 days of completion. Add photos if you can.</p></section>
        <section><h2 className="text-lg font-bold mb-1">How refunds are paid</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">Approved refunds are returned to the card or account you paid with. Banks can take a few working days to show it.</p></section>
      </div>
    </main>
  );
}
