import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return <section className="reference-shell py-16 px-5 text-center" aria-labelledby="not-found-title">
    <p className="reference-label">Page not found</p>
    <h1 id="not-found-title" className="text-3xl my-4">This page does not exist.</h1>
    <p>Check the address or choose a destination below.</p>
    <nav className="flex flex-wrap justify-center gap-4 mt-6" aria-label="Page recovery">
      <Link className="reference-primary p-3" to="/">Browse the library</Link>
      <Link className="reference-outline p-3" to="/tutorials">Tutorials &amp; Labs</Link>
    </nav>
  </section>;
}
