import Link from "next/link";

export const metadata = { title: "Privacy policy | Parrel" };

// Draft text written from a plain template. Have a lawyer review it before launch.
export default function Page() {
  return (
    <main className="min-h-screen bg-white dark:bg-black text-gray-900 dark:text-gray-100">
      <div className="max-w-2xl mx-auto px-5 py-10 space-y-6">
        <Link href="/" className="text-sm font-semibold text-blue-500">Back to Parrel</Link>
        <h1 className="text-3xl font-black">Privacy policy</h1>
        <p className="text-xs text-gray-500">Draft version. Last updated November 2026.</p>
        <section><h2 className="text-lg font-bold mb-1">What we collect</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">Your email, profile details, posts, messages you send, delivery addresses, and order history. We keep only the last four digits and expiry of a payment card, never the full number.</p></section>
        <section><h2 className="text-lg font-bold mb-1">How we use it</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">To run your account, show your posts and store, deliver your orders, pay sellers, keep the platform safe, and send the notifications you choose in Settings.</p></section>
        <section><h2 className="text-lg font-bold mb-1">Who sees it</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">Your profile and posts are public. Your delivery address and phone number are shared only with the seller of an order you place. Verification documents are private and seen only by Parrel administrators.</p></section>
        <section><h2 className="text-lg font-bold mb-1">Your choices</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">You can download your data and delete your account from Settings, Data and privacy. You can turn notification categories on or off at any time.</p></section>
        <section><h2 className="text-lg font-bold mb-1">Contact</h2><p className="text-gray-700 dark:text-gray-300 leading-relaxed">Write to the Parrel team using the support address shown on the website.</p></section>
      </div>
    </main>
  );
}
