// Reading the param on the server lets the client order page use useParams without bailing out during prerender.
export default async function OrderDetailLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  await params;
  return children;
}
