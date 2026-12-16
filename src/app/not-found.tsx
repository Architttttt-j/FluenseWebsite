import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <header className="site-header">
        <nav className="site-nav container" aria-label="Main navigation">
          <Link href="/" className="brand" aria-label="Fluense Pharma home">
            <img src="/fluense-logo.svg" alt="" className="brand-logo" />
          </Link>
        </nav>
      </header>
      <main className="product-detail-page">
        <div className="container">
          <h1>Page not found</h1>
          <p>The page you requested could not be found.</p>
          <Link href="/" className="btn btn-primary" style={{ marginTop: 16 }}>
            Go to home
          </Link>
        </div>
      </main>
    </>
  );
}
