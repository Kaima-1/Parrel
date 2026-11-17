import Link from "next/link";

export const metadata = { title: "Terms of service | Parrel" };

// Draft text written from a plain template. Have a lawyer review it before launch.
export default function Page() {
  return (
    <main className="min-h-screen bg-white dark:bg-black text-gray-900 dark:text-gray-100">
      <div className="max-w-2xl mx-auto px-5 py-10 space-y-6">
        <Link href="/" className="text-sm font-semibold text-blue-500">Back to Parrel</Link>
        <h1 className="text-3xl font-black">Terms of service</h1>
        <p className="text-xs text-gray-500">Draft version. Last updated November 2026.</p>
        <section><h2 className="text-lg font-bold mb-1">Using Parrel</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">Parrel is a social shopping platform where people follow each other, post, chat, and buy from independent stores. You must be at least 18 to open a store and at least 13 to use the app. You are responsible for what you post and for keeping your login safe.</p></section>
        <section><h2 className="text-lg font-bold mb-1">Buying</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">When you place an order you agree to pay the total shown, including delivery. Orders are held until the seller ships. Confirm delivery when your order arrives, or report a problem within 7 days of completion.</p></section>
        <section><h2 className="text-lg font-bold mb-1">Selling</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">Sellers must list only items they own or are allowed to sell, describe them honestly, ship paid orders promptly, and respond to disputes. Parrel keeps a commission on completed orders and pays the rest to the seller after delivery.</p></section>
        <section><h2 className="text-lg font-bold mb-1">Disputes and refunds</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">If you and a seller disagree, either side can ask a Parrel administrator to decide. A decision to refund returns the order total to the buyer.</p></section>
        <section><h2 className="text-lg font-bold mb-1">Removing content or accounts</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">We may remove content or suspend accounts that break these terms or the community guidelines, or that put others at risk.</p></section>
      </div>
    </main>
  );
}
