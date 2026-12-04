import { requestAuth } from '../../auth/authFlow';
export function AuthGate({ title, description }: { title: string; description: string }) {
  return <section className="reference-panel max-w-2xl mx-auto p-8 mt-10 text-center">
    <h1 className="text-2xl font-bold mb-3">{title}</h1>
    <p className="text-sm mb-5">{description}</p>
    <button type="button" className="reference-primary p-3" onClick={() => requestAuth()}>Sign in</button>
  </section>;
}
