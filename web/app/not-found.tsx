import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-6 py-24">
      <h1 className="text-3xl font-bold">There is no page here</h1>
      <p className="text-slate mt-3">
        <Link href="/" className="underline">
          Go to the lead form
        </Link>
      </p>
    </main>
  );
}
