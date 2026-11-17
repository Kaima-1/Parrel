import Link from "next/link";

export const metadata = { title: "Seller policy | Parrel" };

// Draft text written from a plain template. Have a lawyer review it before launch.
export default function Page() {
  return (
    <main className="min-h-screen bg-white dark:bg-black text-gray-900 dark:text-gray-100">
      <div className="max-w-2xl mx-auto px-5 py-10 space-y-6">
        <Link href="/" className="text-sm font-semibold text-blue-500">Back to Parrel</Link>
        <h1 className="text-3xl font-black">Seller policy</h1>
        <p className="text-xs text-gray-500">Draft version. Last updated November 2026.</p>
        <section><h2 className="text-lg font-bold mb-1">Opening a store</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">Create your store, add your products and delivery areas, and add your bank details to be paid. Upload an ID to earn the verified badge.</p></section>
        <section><h2 className="text-lg font-bold mb-1">Fulfilling orders</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">Pack and ship paid orders quickly and add tracking details. You can cancel with a reason if you cannot fulfil an order, and the buyer is refunded.</p></section>
        <section><h2 className="text-lg font-bold mb-1">Fees and payouts</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">Parrel keeps a commission on the item total of each completed order. Your earnings become available when the buyer confirms delivery, or 7 days after shipping with no problem reported, and are paid out weekly.</p></section>
        <section><h2 className="text-lg font-bold mb-1">Disputes</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">Respond to disputes with your side and evidence. If a refund is decided, the earning from that order is taken back.</p></section>
      </div>
    </main>
  );
}
